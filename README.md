# Network Data Capture - Chrome Extension

A standalone Chrome extension for capturing and analyzing network traffic while browsing. Perfect for game development, API analysis, and debugging web applications.

## Features

- ✅ **Toggle On/Off**: Start and stop network capture with a single click
- ✅ **Custom File Names**: Name your log files before saving for easy organization
- ✅ **Complete Network Capture**: Captures all requests and responses, including iframe traffic
- ✅ **Real-time Statistics**: See request and response counts as you browse
- ✅ **JSON Export**: Save captured data as JSON files for analysis
- ✅ **Frame Tracking**: Tracks network requests from all frames (main page + iframes)

## Installation

### From Source (Developer Mode)

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top right)
3. Click "Load unpacked"
4. Select the `Network Capture Extension` folder
5. The extension icon should appear in your toolbar

## Usage

1. **Navigate to the website** you want to analyze
2. **Click the extension icon** in your toolbar
3. **Enter a name** for your log file (e.g., "turbo_mines_test_1")
4. **Click "Start Capture"** to begin recording network traffic
5. **Interact with the website** - all network requests/responses are captured
6. **Click "Stop Capture"** when finished
7. **Click "Save Log"** to download the JSON file

## Log File Format

The saved JSON file contains:

```json
{
  "logName": "your_log_name",
  "captureStart": "2026-01-15T...",
  "captureEnd": "2026-01-15T...",
  "totalRequests": 150,
  "totalResponses": 148,
  "requests": [...],
  "responses": [...]
}
```

Each request/response includes:
- URL
- Method (for requests)
- Headers
- Status code (for responses)
- Response body (for JSON/text responses)
- Frame ID (to identify iframe requests)
- Timestamp

## Analysis

The captured JSON files can be analyzed using:
- The analysis tools from the main automation project
- Any JSON viewer/analyzer
- Custom scripts for specific patterns

## Permissions

This extension requires:
- **debugger**: To access Chrome DevTools Protocol for network capture
- **storage**: To store capture state
- **downloads**: To save log files
- **tabs**: To access the current tab for capture

## Technical Details

- Uses Chrome Debugger API (CDP) for network capture
- Captures all network traffic including iframes
- Captures response bodies for JSON/text responses
- Thread-safe data collection
- Handles tab closure and extension unload gracefully

## Notes

- The extension must be active on a tab to capture its network traffic
- Large response bodies may not be captured (size limits apply)
- The extension will automatically stop capture if the tab is closed
- Make sure to stop capture before closing the extension popup for best results

## Troubleshooting

**Capture won't start:**
- Make sure you're on a valid web page (not chrome:// pages)
- Check that the extension has all required permissions
- Try refreshing the page and starting again

**No data captured:**
- Make sure you interact with the page after starting capture
- Check that network requests are actually being made (use browser DevTools)
- Some pages may block debugger attachment

**Can't save log:**
- Make sure capture has been stopped
- Check that there's data to save (request/response counts > 0)
- Ensure downloads are allowed in Chrome settings
