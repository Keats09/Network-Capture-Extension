/**
 * Background Service Worker for Network Capture Extension
 * 
 * Handles network capture using Chrome Debugger API (CDP)
 * Captures all network requests and responses including iframes
 */

let isCapturing = false;
let networkData = {
  requests: [],
  responses: [],
  requestIdToUrl: {},
  startTime: null,
  endTime: null,
  logName: null
};

let currentTabId = null;

// Listen for messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'startCapture') {
    startCapture(message.logName);
    sendResponse({ success: true });
  } else if (message.action === 'stopCapture') {
    stopCapture();
    sendResponse({ success: true });
  } else if (message.action === 'getStatus') {
    sendResponse({ 
      isCapturing: isCapturing,
      requestCount: networkData.requests.length,
      responseCount: networkData.responses.length,
      logName: networkData.logName
    });
  } else if (message.action === 'saveLog') {
    saveLog(message.logName).then(() => {
      sendResponse({ success: true });
    }).catch((error) => {
      sendResponse({ success: false, error: error.message });
    });
    return true; // Keep channel open for async response
  }
  
  return true;
});

/**
 * Starts network capture on the current active tab
 */
async function startCapture(logName) {
  if (isCapturing) {
    console.log('Capture already in progress');
    return;
  }

  try {
    // Get the current active tab
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tabs.length === 0) {
      throw new Error('No active tab found');
    }
    
    currentTabId = tabs[0].id;
    
    // Reset network data
    networkData = {
      requests: [],
      responses: [],
      requestIdToUrl: {},
      startTime: new Date().toISOString(),
      endTime: null,
      logName: logName || 'network_capture'
    };
    
    // Attach debugger to the tab
    await chrome.debugger.attach(
      { tabId: currentTabId },
      '1.3',
      () => {
        // Enable Network domain
        chrome.debugger.sendCommand(
          { tabId: currentTabId },
          'Network.enable',
          {
            maxResourceBufferSize: 100 * 1024 * 1024,  // 100MB
            maxTotalBufferSize: 200 * 1024 * 1024      // 200MB
          },
          () => {
            // Enable Page domain for frame tracking
            chrome.debugger.sendCommand(
              { tabId: currentTabId },
              'Page.enable',
              {},
              () => {
                isCapturing = true;
                console.log('Network capture started');
                
                // Update badge
                chrome.action.setBadgeText({ text: 'ON', tabId: currentTabId });
                chrome.action.setBadgeBackgroundColor({ color: '#00ff00' });
              }
            );
          }
        );
      }
    );
    
    // Listen for debugger events
    chrome.debugger.onEvent.addListener(handleDebuggerEvent);
    
  } catch (error) {
    console.error('Error starting capture:', error);
    throw error;
  }
}

/**
 * Stops network capture
 */
function stopCapture() {
  if (!isCapturing) {
    return;
  }
  
  isCapturing = false;
  networkData.endTime = new Date().toISOString();
  
  // Detach debugger
  if (currentTabId !== null) {
    chrome.debugger.detach({ tabId: currentTabId }, () => {
      console.log('Network capture stopped');
      
      // Update badge
      chrome.action.setBadgeText({ text: '', tabId: currentTabId });
      
      // Notify popup
      chrome.runtime.sendMessage({ 
        action: 'captureStopped',
        requestCount: networkData.requests.length,
        responseCount: networkData.responses.length
      });
    });
  }
  
  // Remove event listener
  chrome.debugger.onEvent.removeListener(handleDebuggerEvent);
}

/**
 * Handles debugger events (network requests/responses)
 */
function handleDebuggerEvent(source, method, params) {
  if (!isCapturing || source.tabId !== currentTabId) {
    return;
  }
  
  try {
    if (method === 'Network.requestWillBeSent') {
      // Capture request
      const requestData = {
        timestamp: new Date().toISOString(),
        type: 'request',
        data: {
          requestId: params.requestId,
          url: params.request.url,
          method: params.request.method,
          headers: params.request.headers,
          postData: params.request.postData,
          frameId: params.frameId,
          initiator: params.initiator
        }
      };
      
      networkData.requests.push(requestData);
      networkData.requestIdToUrl[params.requestId] = params.request.url;
      
    } else if (method === 'Network.responseReceived') {
      // Capture response metadata
      const responseData = {
        timestamp: new Date().toISOString(),
        type: 'response',
        data: {
          requestId: params.requestId,
          url: params.response.url,
          status: params.response.status,
          statusText: params.response.statusText,
          headers: params.response.headers,
          mimeType: params.response.mimeType,
          frameId: params.frameId
        }
      };
      
      networkData.responses.push(responseData);
      
      // Try to get response body for JSON/text responses
      if (params.response.mimeType && 
          (params.response.mimeType.includes('json') || 
           params.response.mimeType.includes('text'))) {
        chrome.debugger.sendCommand(
          { tabId: currentTabId },
          'Network.getResponseBody',
          { requestId: params.requestId },
          (response) => {
            if (response && !chrome.runtime.lastError) {
              // Find the response entry and add body
              const responseEntry = networkData.responses.find(
                r => r.data.requestId === params.requestId
              );
              if (responseEntry) {
                responseEntry.data.body = response.body;
                responseEntry.data.base64Encoded = response.base64Encoded;
              }
            }
          }
        );
      }
      
    } else if (method === 'Network.loadingFinished') {
      // Request completed
      // Could fetch response body here if needed
    }
  } catch (error) {
    console.error('Error handling debugger event:', error);
  }
}

/**
 * Saves the captured network data to a JSON file
 * Saves to Network Capture Extension folder in Downloads
 */
async function saveLog(logName) {
  if (networkData.requests.length === 0 && networkData.responses.length === 0) {
    throw new Error('No network data to save');
  }
  
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
  const filename = `Network Capture Extension/${logName || 'network_capture'}_${timestamp}.json`;
  
  const logData = {
    logName: logName || 'network_capture',
    captureStart: networkData.startTime,
    captureEnd: networkData.endTime,
    totalRequests: networkData.requests.length,
    totalResponses: networkData.responses.length,
    requests: networkData.requests,
    responses: networkData.responses
  };
  
  // Convert to data URL (works in service workers)
  const jsonString = JSON.stringify(logData, null, 2);
  const dataUrl = 'data:application/json;charset=utf-8,' + encodeURIComponent(jsonString);
  
  // Download the file to Network Capture Extension folder
  await chrome.downloads.download({
    url: dataUrl,
    filename: filename,
    saveAs: false  // Auto-save to Downloads/Network Capture Extension folder
  });
  
  console.log(`Network log saved: ${filename}`);
}

// Handle tab close - stop capture if tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabId === currentTabId && isCapturing) {
    stopCapture();
  }
});

// Handle extension unload - stop capture
chrome.runtime.onSuspend.addListener(() => {
  if (isCapturing) {
    stopCapture();
  }
});
