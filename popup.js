/**
 * Popup Script for Network Capture Extension
 * 
 * Handles UI interactions and communication with background script
 */

// Verify NetworkAnalyzer is loaded immediately when popup.js runs
// analysis.js should have already executed since it's loaded before this script
console.log('[popup.js] Checking for NetworkAnalyzer...');
console.log('[popup.js] typeof NetworkAnalyzer:', typeof NetworkAnalyzer);
console.log('[popup.js] typeof window:', typeof window);
if (typeof window !== 'undefined') {
  console.log('[popup.js] typeof window.NetworkAnalyzer:', typeof window.NetworkAnalyzer);
}

let isCapturing = false;
let statsInterval = null;

// DOM elements
const statusDiv = document.getElementById('status');
const logNameInput = document.getElementById('logName');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const saveBtn = document.getElementById('saveBtn');
const requestCountSpan = document.getElementById('requestCount');
const responseCountSpan = document.getElementById('responseCount');
const errorDiv = document.getElementById('error');

// Tab elements
const tabButtons = document.querySelectorAll('.tab-button');
const captureTab = document.getElementById('captureTab');
const analyzeTab = document.getElementById('analyzeTab');
const logFileInput = document.getElementById('logFileInput');
const analyzeBtn = document.getElementById('analyzeBtn');
const analysisResults = document.getElementById('analysisResults');

// Initialize
updateStatus();
startStatsPolling();

// Event listeners
startBtn.addEventListener('click', startCapture);
stopBtn.addEventListener('click', stopCapture);
saveBtn.addEventListener('click', saveLog);

// Tab switching
tabButtons.forEach(button => {
  button.addEventListener('click', () => {
    const tabName = button.dataset.tab;
    
    // Update button states
    tabButtons.forEach(btn => btn.classList.remove('active'));
    button.classList.add('active');
    
    // Update tab content
    captureTab.classList.remove('active');
    analyzeTab.classList.remove('active');
    
    if (tabName === 'capture') {
      captureTab.classList.add('active');
    } else {
      analyzeTab.classList.add('active');
    }
  });
});

// File input change
logFileInput.addEventListener('change', (e) => {
  analyzeBtn.disabled = !e.target.files || e.target.files.length === 0;
});

// Analyze button
analyzeBtn.addEventListener('click', analyzeLogFile);

// Listen for messages from background
chrome.runtime.onMessage.addListener((message) => {
  if (message.action === 'captureStopped') {
    isCapturing = false;
    updateStatus();
    updateStats();
  }
});

/**
 * Starts network capture
 */
async function startCapture() {
  const logName = logNameInput.value.trim() || 'network_capture';
  
  if (!logName) {
    showError('Please enter a log file name');
    return;
  }
  
  try {
    hideError();
    
    const response = await chrome.runtime.sendMessage({
      action: 'startCapture',
      logName: logName
    });
    
    if (response && response.success) {
      isCapturing = true;
      updateStatus();
      logNameInput.disabled = true;
    } else {
      showError('Failed to start capture. Make sure you have the required permissions.');
    }
  } catch (error) {
    console.error('Error starting capture:', error);
    showError('Error: ' + error.message);
  }
}

/**
 * Stops network capture
 */
async function stopCapture() {
  try {
    hideError();
    
    const response = await chrome.runtime.sendMessage({
      action: 'stopCapture'
    });
    
    if (response && response.success) {
      isCapturing = false;
      updateStatus();
      logNameInput.disabled = false;
    }
  } catch (error) {
    console.error('Error stopping capture:', error);
    showError('Error: ' + error.message);
  }
}

/**
 * Saves the captured log
 */
async function saveLog() {
  const logName = logNameInput.value.trim() || 'network_capture';
  
  try {
    hideError();
    
    const response = await chrome.runtime.sendMessage({
      action: 'saveLog',
      logName: logName
    });
    
    if (response && response.success) {
      // Show success message
      const originalText = saveBtn.textContent;
      saveBtn.textContent = 'Saved!';
      saveBtn.disabled = true;
      
      setTimeout(() => {
        saveBtn.textContent = originalText;
        saveBtn.disabled = false;
      }, 2000);
    } else {
      showError(response.error || 'Failed to save log');
    }
  } catch (error) {
    console.error('Error saving log:', error);
    showError('Error: ' + error.message);
  }
}

/**
 * Updates the UI status
 */
function updateStatus() {
  if (isCapturing) {
    statusDiv.textContent = 'Capture Active';
    statusDiv.className = 'status active';
    startBtn.disabled = true;
    stopBtn.disabled = false;
    saveBtn.disabled = true; // Can't save while capturing
  } else {
    statusDiv.textContent = 'Capture Inactive';
    statusDiv.className = 'status inactive';
    startBtn.disabled = false;
    stopBtn.disabled = true;
    saveBtn.disabled = false;
  }
}

/**
 * Updates statistics display
 */
async function updateStats() {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'getStatus'
    });
    
    if (response) {
      requestCountSpan.textContent = response.requestCount || 0;
      responseCountSpan.textContent = response.responseCount || 0;
      isCapturing = response.isCapturing || false;
      
      if (response.logName) {
        logNameInput.value = response.logName;
      }
      
      updateStatus();
    }
  } catch (error) {
    console.error('Error updating stats:', error);
  }
}

/**
 * Starts polling for status updates
 */
function startStatsPolling() {
  updateStats();
  statsInterval = setInterval(updateStats, 1000); // Update every second
}

/**
 * Shows an error message
 */
function showError(message) {
  errorDiv.textContent = message;
  errorDiv.classList.add('show');
}

/**
 * Hides the error message
 */
function hideError() {
  errorDiv.classList.remove('show');
}

/**
 * Analyzes a selected log file
 */
async function analyzeLogFile() {
  const file = logFileInput.files[0];
  if (!file) {
    showError('Please select a log file');
    return;
  }
  
  try {
    hideError();
    analyzeBtn.disabled = true;
    analyzeBtn.textContent = 'Analyzing...';
    
    // Read file
    const text = await file.text();
    const logData = JSON.parse(text);
    
    // Get NetworkAnalyzer from window (explicitly assigned in analysis.js)
    // Wait a tiny bit to ensure analysis.js has executed
    await new Promise(resolve => setTimeout(resolve, 10));
    
    if (typeof window === 'undefined' || typeof window.NetworkAnalyzer === 'undefined') {
      // Try alternative locations
      let NetworkAnalyzerClass = null;
      if (typeof window !== 'undefined' && window.NetworkAnalyzer) {
        NetworkAnalyzerClass = window.NetworkAnalyzer;
      } else if (typeof NetworkAnalyzer !== 'undefined') {
        NetworkAnalyzerClass = NetworkAnalyzer;
      } else if (typeof self !== 'undefined' && self.NetworkAnalyzer) {
        NetworkAnalyzerClass = self.NetworkAnalyzer;
      }
      
      if (!NetworkAnalyzerClass) {
        throw new Error('NetworkAnalyzer not loaded. Check browser console for errors in analysis.js');
      }
      
      const analyzer = new NetworkAnalyzerClass(logData);
      const analysis = analyzer.generateComprehensiveAnalysis();
      displayAnalysisResults(analysis);
      return;
    }
    
    // Create analyzer
    const analyzer = new window.NetworkAnalyzer(logData);
    
    // Generate comprehensive analysis
    const analysis = analyzer.generateComprehensiveAnalysis();
    
    // Display results
    displayAnalysisResults(analysis);
    
    analyzeBtn.disabled = false;
    analyzeBtn.textContent = 'Analyze Log';
    
  } catch (error) {
    console.error('Error analyzing log:', error);
    showError('Error analyzing log: ' + error.message);
    analyzeBtn.disabled = false;
    analyzeBtn.textContent = 'Analyze Log';
  }
}

/**
 * Displays analysis results in the UI
 */
function displayAnalysisResults(analysis) {
  let html = '<div class="analysis-results">';
  
  // Summary
  html += '<div class="analysis-section">';
  html += '<h3>📊 Summary</h3>';
  html += `<div class="analysis-item">Total Requests: <strong>${analysis.summary.totalRequests}</strong></div>`;
  html += `<div class="analysis-item">Total Responses: <strong>${analysis.summary.totalResponses}</strong></div>`;
  if (analysis.summary.captureStart) {
    html += `<div class="analysis-item">Capture Start: ${new Date(analysis.summary.captureStart).toLocaleString()}</div>`;
  }
  if (analysis.summary.captureEnd) {
    html += `<div class="analysis-item">Capture End: ${new Date(analysis.summary.captureEnd).toLocaleString()}</div>`;
  }
  if (analysis.summary.captureDuration) {
    html += `<div class="analysis-item">Duration: <strong>${analysis.summary.captureDuration} seconds</strong></div>`;
  }
  html += '</div>';
  
  // Exploitable Opportunities - ADVANTAGE PLAY FOCUS
  if (analysis.advantageAnalysis) {
    const adv = analysis.advantageAnalysis;
    html += '<div class="analysis-section">';
    html += '<h3>⚡ Exploitable Opportunities</h3>';
    
    // Advantage Score
    const advantageLevel = adv.advantageScore >= 50 ? 'high' : adv.advantageScore >= 30 ? 'medium' : 'low';
    html += `<div class="risk-score ${advantageLevel}" style="background: ${advantageLevel === 'high' ? '#2d5a2d' : advantageLevel === 'medium' ? '#5a4d1e' : '#4a4a2d'}; color: ${advantageLevel === 'high' ? '#90ee90' : advantageLevel === 'medium' ? '#ffcc44' : '#ffffaa'}; border: 2px solid ${advantageLevel === 'high' ? '#4a9eff' : advantageLevel === 'medium' ? '#ffcc44' : '#ffff44'};">`;
    html += `Advantage Score: <strong>${adv.advantageScore}</strong> | `;
    html += `Total Opportunities: <strong>${adv.totalOpportunities}</strong>`;
    html += '</div>';
    
    // Opportunity breakdown
    html += '<div class="analysis-item"><strong>Opportunity Breakdown:</strong></div>';
    html += `<div class="analysis-item" style="margin-left: 15px;">High Value: ${adv.byExploitability.high.length} | Medium Value: ${adv.byExploitability.medium.length} | Low Value: ${adv.byExploitability.low.length}</div>`;
    
    // Show opportunities by exploitability
    ['high', 'medium', 'low'].forEach(level => {
      if (adv.byExploitability[level].length > 0) {
        html += `<div class="analysis-item" style="margin-top: 10px;"><strong>${level.toUpperCase()} VALUE OPPORTUNITIES (${adv.byExploitability[level].length}):</strong></div>`;
        adv.byExploitability[level].slice(0, 10).forEach(opp => {
          html += `<div class="vulnerability ${level}">`;
          html += `<div class="vulnerability-title">${opp.name}</div>`;
          html += `<div class="vulnerability-detail">Location: ${opp.location}</div>`;
          html += `<div class="vulnerability-detail">Strategic Value: ${opp.strategicValue || opp.potentialUse || 'N/A'}</div>`;
          if (opp.potentialUse) {
            html += `<div class="recommendation">💡 ${opp.potentialUse}</div>`;
          }
          if (opp.callFrequency) {
            html += `<div class="vulnerability-detail">Call Frequency: ${opp.callFrequency} (${opp.totalCalls} total calls)</div>`;
          }
          html += '</div>';
        });
        if (adv.byExploitability[level].length > 10) {
          html += `<div class="analysis-item" style="margin-left: 15px;">... and ${adv.byExploitability[level].length - 10} more ${level} value opportunities</div>`;
        }
      }
    });
    
    // Opportunity summary
    if (adv.summary) {
      html += '<div class="analysis-item" style="margin-top: 10px;"><strong>Opportunity Summary:</strong></div>';
      html += `<div class="analysis-item" style="margin-left: 15px;">Access Opportunities: ${adv.summary.accessOpportunities}</div>`;
      html += `<div class="analysis-item" style="margin-left: 15px;">Endpoint Opportunities: ${adv.summary.endpointOpportunities}</div>`;
      html += `<div class="analysis-item" style="margin-left: 15px;">API Exploitation: ${adv.summary.apiOpportunities}</div>`;
      html += `<div class="analysis-item" style="margin-left: 15px;">Information Opportunities: ${adv.summary.informationOpportunities}</div>`;
    }
    
    html += '</div>';
  }
  
  // Gameplay Data
  html += '<div class="analysis-section">';
  html += '<h3>🎮 Gameplay Data</h3>';
  html += `<div class="analysis-item">Requests: ${analysis.gameplayData.requests}</div>`;
  html += `<div class="analysis-item">Responses: ${analysis.gameplayData.responses}</div>`;
  if (analysis.gameplayData.keyFindings && analysis.gameplayData.keyFindings.length > 0) {
    html += '<div class="analysis-item"><strong>Key Findings:</strong></div>';
    analysis.gameplayData.keyFindings.forEach(finding => {
      html += `<div class="analysis-item" style="margin-left: 15px;">• ${finding}</div>`;
    });
  }
  html += '</div>';
  
  // Purchasing Data
  html += '<div class="analysis-section">';
  html += '<h3>💰 Purchasing Data</h3>';
  html += `<div class="analysis-item">Requests: ${analysis.purchasingData.requests}</div>`;
  html += `<div class="analysis-item">Responses: ${analysis.purchasingData.responses}</div>`;
  html += `<div class="analysis-item">Packages Discovered: <strong>${analysis.purchasingData.packages.length}</strong></div>`;
  
  // EV and Value Analysis - ADVANTAGE PLAY FOCUS
  if (analysis.purchasingData.valueAnalysis) {
    const val = analysis.purchasingData.valueAnalysis;
    html += '<div class="analysis-item" style="margin-top: 10px;"><strong>💰 Expected Value (EV) Analysis:</strong></div>';
    
    if (val.bestEV && val.bestEV.ev) {
      html += '<div class="strategy-item" style="border-left-color: #4a9eff;">';
      html += `<strong>Best EV Package:</strong> `;
      html += `${val.bestEV.gcAmount?.toLocaleString() || 'N/A'} GC for $${val.bestEV.price || 'N/A'} `;
      html += `| EV: $${val.bestEV.ev.ev.toFixed(2)} (${val.bestEV.ev.evPercent.toFixed(2)}%)`;
      html += `| Expected Return: ${val.bestEV.ev.expectedReturn.toFixed(0)} coins`;
      html += '</div>';
    }
    
    if (val.bestValue) {
      html += '<div class="strategy-item" style="border-left-color: #90ee90;">';
      html += `<strong>Best Value (Bonus Hunting):</strong> `;
      html += `${val.bestValue.gcAmount?.toLocaleString() || 'N/A'} GC for $${val.bestValue.price || 'N/A'} `;
      html += `(${(val.bestValue.coinsPerDollar || 0).toFixed(2)} coins/$)`;
      if (val.bestValue.bonusPercent > 0) {
        html += ` | Bonus: ${val.bestValue.bonusPercent.toFixed(1)}%`;
      }
      html += '</div>';
    }
    
    if (val.averageEV !== undefined) {
      html += '<div class="analysis-item" style="margin-top: 8px;">';
      html += `Average Package EV: <strong>$${val.averageEV.toFixed(2)}</strong> `;
      const avgRTP = analysis.gameSelectionData?.strategyAnalysis?.averageRTP || 0.96;
      html += `(Based on ${(avgRTP * 100).toFixed(2)}% average game RTP)`;
      html += '</div>';
    }
    
    if (val.recommendations && val.recommendations.length > 0) {
      html += '<div class="analysis-item" style="margin-top: 8px;"><strong>Top EV Recommendations:</strong></div>';
      val.recommendations.forEach(rec => {
        html += '<div class="strategy-item" style="margin-left: 15px;">';
        html += `<strong>#${rec.rank}:</strong> ${rec.package.gcAmount?.toLocaleString() || 'N/A'} GC - $${rec.package.price || 'N/A'} `;
        if (rec.package.ev) {
          html += `| EV: $${rec.package.ev.ev.toFixed(2)} `;
        }
        html += `| ${rec.reason}`;
        html += '</div>';
      });
    }
  }
  
  if (analysis.purchasingData.packages.length > 0) {
    html += '<div class="analysis-item" style="margin-top: 10px;"><strong>All Packages:</strong></div>';
    analysis.purchasingData.packages.slice(0, 10).forEach((pkg, i) => {
      const gc = pkg.gcAmount || pkg.gc_amount || 0;
      const sc = pkg.scAmount || pkg.sc_amount || 0;
      const price = pkg.price || 0;
      const cpd = pkg.coinsPerDollar || 0;
      html += '<div class="analysis-item" style="margin-left: 15px;">';
      html += `${i + 1}. ${typeof gc === 'number' ? gc.toLocaleString() : gc} GC`;
      if (sc > 0) html += ` (+ ${sc} SC)`;
      html += ` - $${price}`;
      if (cpd > 0) html += ` (${cpd.toFixed(2)} coins/$)`;
      if (pkg.bonusPercent > 0) html += ` | Bonus: ${pkg.bonusPercent.toFixed(1)}%`;
      html += '</div>';
    });
    if (analysis.purchasingData.packages.length > 10) {
      html += `<div class="analysis-item" style="margin-left: 15px;">... and ${analysis.purchasingData.packages.length - 10} more packages</div>`;
    }
  }
  if (analysis.purchasingData.keyFindings && analysis.purchasingData.keyFindings.length > 0) {
    html += '<div class="analysis-item" style="margin-top: 10px;"><strong>Key Findings:</strong></div>';
    analysis.purchasingData.keyFindings.forEach(finding => {
      html += `<div class="analysis-item" style="margin-left: 15px;">• ${finding}</div>`;
    });
  }
  html += '</div>';
  
  // Game Selection Data
  html += '<div class="analysis-section">';
  html += '<h3>🎯 Game Selection Data</h3>';
  html += `<div class="analysis-item">Requests: ${analysis.gameSelectionData.requests}</div>`;
  html += `<div class="analysis-item">Responses: ${analysis.gameSelectionData.responses}</div>`;
  html += `<div class="analysis-item">Games Discovered: <strong>${analysis.gameSelectionData.gameInsights.totalGames}</strong></div>`;
  html += `<div class="analysis-item">Games with RTP: ${analysis.gameSelectionData.gameInsights.gamesWithRTP.length}</div>`;
  html += `<div class="analysis-item">High RTP Games (≥95%): <strong>${analysis.gameSelectionData.gameInsights.highRTPGames.length}</strong></div>`;
  
  // Strategic Game Analysis - ADVANTAGE PLAY FOCUS
  if (analysis.gameSelectionData.strategyAnalysis) {
    const strat = analysis.gameSelectionData.strategyAnalysis;
    html += '<div class="analysis-item" style="margin-top: 10px;"><strong>🎯 Advantage Play Game Strategy:</strong></div>';
    
    if (strat.recommendations) {
      if (strat.recommendations.bestForAdvantagePlay) {
        const g = strat.recommendations.bestForAdvantagePlay;
        html += '<div class="strategy-item" style="border-left-color: #4a9eff; background: #1e2d2d;">';
        html += `<strong>⭐ Best for Advantage Play:</strong> ${g.name || g.gameName || 'Unknown'} `;
        if (g.ev) {
          html += `| RTP: ${g.ev.rtpPercent.toFixed(2)}% | House Edge: ${g.ev.houseEdge.toFixed(2)}%`;
        } else if (g.extractedRTP) {
          html += `| RTP: ${((g.extractedRTP || 0) * 100).toFixed(2)}%`;
        }
        if (g.minBet) html += ` | Min Bet: $${g.minBet}`;
        if (g.provider) html += ` | Provider: ${g.provider}`;
        html += '</div>';
      }
      if (strat.recommendations.bestRTP) {
        const g = strat.recommendations.bestRTP;
        html += '<div class="strategy-item">';
        html += `<strong>Highest RTP:</strong> ${g.name || g.gameName || 'Unknown'} `;
        if (g.ev) {
          html += `(${g.ev.rtpPercent.toFixed(2)}% RTP, ${g.ev.houseEdge.toFixed(2)}% house edge)`;
        } else if (g.extractedRTP) {
          html += `(${((g.extractedRTP || 0) * 100).toFixed(2)}% RTP)`;
        }
        if (g.provider) html += ` | Provider: ${g.provider}`;
        html += '</div>';
      }
      if (strat.recommendations.bestValue) {
        const g = strat.recommendations.bestValue;
        html += '<div class="strategy-item">';
        html += `<strong>Best Value (Low Min + High RTP):</strong> ${g.name || g.gameName || 'Unknown'}`;
        if (g.minBet) html += ` | Min: $${g.minBet}`;
        if (g.maxBet) html += ` | Max: $${g.maxBet}`;
        if (g.extractedRTP) html += ` | RTP: ${((g.extractedRTP || 0) * 100).toFixed(2)}%`;
        html += '</div>';
      }
    }
    
    if (strat.veryHighRTPCount > 0) {
      html += '<div class="analysis-item" style="margin-top: 8px;">';
      html += `<strong>Excellent Games (≥97% RTP):</strong> ${strat.veryHighRTPCount} games found - `;
      html += `These offer the lowest house edge for advantage play`;
      html += '</div>';
    }
    
    if (strat.bestOverallGames && strat.bestOverallGames.length > 0) {
      html += '<div class="analysis-item" style="margin-top: 8px;"><strong>Top Advantage Play Games (High RTP + Low Min Bet):</strong></div>';
      strat.bestOverallGames.slice(0, 5).forEach((game, i) => {
        html += '<div class="strategy-item" style="margin-left: 15px;">';
        html += `${i + 1}. ${game.name || game.gameName || 'Unknown'} - `;
        if (game.ev) {
          html += `${game.ev.rtpPercent.toFixed(2)}% RTP (${game.ev.houseEdge.toFixed(2)}% house edge)`;
        } else if (game.extractedRTP) {
          html += `${((game.extractedRTP || 0) * 100).toFixed(2)}% RTP`;
        }
        if (game.minBet) html += ` | Min: $${game.minBet}`;
        html += '</div>';
      });
    }
    
    if (strat.averageRTP) {
      html += '<div class="analysis-item" style="margin-top: 8px;">';
      html += `Average Game RTP: <strong>${(strat.averageRTP * 100).toFixed(2)}%</strong> `;
      html += `(Used for package EV calculations)`;
      html += '</div>';
    }
  }
  
  if (analysis.gameSelectionData.discoveredGames && analysis.gameSelectionData.discoveredGames.length > 0) {
    html += '<div class="analysis-item" style="margin-top: 10px;"><strong>Discovered Games:</strong></div>';
    analysis.gameSelectionData.discoveredGames.slice(0, 15).forEach((game, i) => {
      const name = game.name || game.gameName || 'Unknown';
      const gameId = game.masterCasinoGameId || game.gameId || 'N/A';
      const rtp = game.extractedRTP ? ((game.extractedRTP * 100).toFixed(2) + '%') : (game.rtp || game.moreDetails?.RTP || 'N/A');
      const provider = game.masterCasinoProvider?.name || game.provider || game.providerName || 'N/A';
      html += '<div class="analysis-item" style="margin-left: 15px;">';
      html += `${i + 1}. <strong>${name}</strong> (ID: ${gameId})`;
      if (rtp !== 'N/A') html += ` | RTP: ${rtp}`;
      html += ` | Provider: ${provider}`;
      if (game.minBet) html += ` | Min Bet: $${game.minBet}`;
      if (game.maxBet) html += ` | Max Bet: $${game.maxBet}`;
      if (game.features && game.features.length > 0) {
        html += ` | Features: ${game.features.join(', ')}`;
      }
      html += '</div>';
    });
    if (analysis.gameSelectionData.discoveredGames.length > 15) {
      html += `<div class="analysis-item" style="margin-left: 15px;">... and ${analysis.gameSelectionData.discoveredGames.length - 15} more games</div>`;
    }
  }
  
  if (Object.keys(analysis.gameSelectionData.gameInsights.gamesByProvider).length > 0) {
    html += '<div class="analysis-item" style="margin-top: 10px;"><strong>Games by Provider:</strong></div>';
    for (const [provider, games] of Object.entries(analysis.gameSelectionData.gameInsights.gamesByProvider)) {
      html += `<div class="analysis-item" style="margin-left: 15px;">• ${provider}: ${games.length} games</div>`;
    }
  }
  
  if (analysis.gameSelectionData.keyFindings && analysis.gameSelectionData.keyFindings.length > 0) {
    html += '<div class="analysis-item" style="margin-top: 10px;"><strong>Key Findings:</strong></div>';
    analysis.gameSelectionData.keyFindings.forEach(finding => {
      html += `<div class="analysis-item" style="margin-left: 15px;">• ${finding}</div>`;
    });
  }
  html += '</div>';
  
  // API Endpoints
  if (analysis.apiEndpoints && analysis.apiEndpoints.length > 0) {
    html += '<div class="analysis-section">';
    html += '<h3>🔌 Discovered API Endpoints</h3>';
    html += `<div class="analysis-item">Total Unique Endpoints: <strong>${analysis.apiEndpoints.length}</strong></div>`;
    html += '<div class="analysis-item" style="margin-top: 8px;"><strong>Top Endpoints:</strong></div>';
    analysis.apiEndpoints.slice(0, 15).forEach(endpoint => {
      html += '<div class="analysis-item" style="margin-left: 15px;">';
      html += `<strong>${endpoint.method}</strong> ${endpoint.path}`;
      html += ` (${endpoint.requestCount} calls)`;
      if (endpoint.hasAuth) html += ' 🔒';
      html += '</div>';
    });
    if (analysis.apiEndpoints.length > 15) {
      html += `<div class="analysis-item" style="margin-left: 15px;">... and ${analysis.apiEndpoints.length - 15} more endpoints</div>`;
    }
    html += '</div>';
  }
  
  // Authentication Data
  if (analysis.authData) {
    const auth = analysis.authData;
    const totalAuth = (auth.tokens?.length || 0) + (auth.sessions?.length || 0) + (auth.apiKeys?.length || 0);
    if (totalAuth > 0) {
      html += '<div class="analysis-section">';
      html += '<h3>🔑 Authentication Data Discovered</h3>';
      html += `<div class="analysis-item">Tokens Found: <strong>${auth.tokens?.length || 0}</strong></div>`;
      html += `<div class="analysis-item">Sessions Found: <strong>${auth.sessions?.length || 0}</strong></div>`;
      html += `<div class="analysis-item">API Keys Found: <strong>${auth.apiKeys?.length || 0}</strong></div>`;
      if (auth.tokens && auth.tokens.length > 0) {
        html += '<div class="analysis-item" style="margin-top: 8px;"><strong>Token Locations:</strong></div>';
        auth.tokens.slice(0, 5).forEach(token => {
          html += '<div class="analysis-item" style="margin-left: 15px;">';
          html += `${token.type} at ${token.location}`;
          html += ` (${token.preview})`;
          html += '</div>';
        });
      }
      html += '</div>';
    }
  }
  
  // Balance Data
  if (analysis.gameplayData.balanceData && analysis.gameplayData.balanceData.length > 0) {
    html += '<div class="analysis-section">';
    html += '<h3>💵 Balance/Wallet Data</h3>';
    html += `<div class="analysis-item">Balance Records Found: <strong>${analysis.gameplayData.balanceData.length}</strong></div>`;
    const latestBalance = analysis.gameplayData.balanceData[analysis.gameplayData.balanceData.length - 1];
    if (latestBalance) {
      html += '<div class="analysis-item">Latest Balance: ';
      html += `<strong>${latestBalance.value.toLocaleString()} ${latestBalance.currency}</strong>`;
      html += '</div>';
    }
    html += '</div>';
  }
  
  html += '</div>';
  
  analysisResults.innerHTML = html;
  analysisResults.style.display = 'block';
}

// Clean up on popup close
window.addEventListener('beforeunload', () => {
  if (statsInterval) {
    clearInterval(statsInterval);
  }
});
