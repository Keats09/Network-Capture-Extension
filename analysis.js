/**
 * Network Analysis Module for Chrome Extension
 * 
 * Advanced analysis engine for captured network logs
 * Designed for advantage players seeking EV (Expected Value) opportunities
 * Focuses on strategic insights, exploitable patterns, and comprehensive data extraction
 */

// Declare class - this should be available in global scope in popup context
class NetworkAnalyzer {
  constructor(logData) {
    this.logData = logData;
    this.requests = logData.requests || [];
    this.responses = logData.responses || [];
    this.requestResponsePairs = this.pairRequestsAndResponses();
  }

  /**
   * Pair requests with their corresponding responses
   */
  pairRequestsAndResponses() {
    const pairs = new Map();
    const responseMap = new Map();
    
    // Index responses by requestId
    this.responses.forEach(resp => {
      if (resp.data?.requestId) {
        responseMap.set(resp.data.requestId, resp);
      }
    });
    
    // Pair requests with responses
    this.requests.forEach(req => {
      if (req.data?.requestId) {
        pairs.set(req.data.requestId, {
          request: req,
          response: responseMap.get(req.data.requestId) || null
        });
      }
    });
    
    return pairs;
  }

  /**
   * Get all requests from a specific frame ID
   */
  getRequestsByFrameId(frameId) {
    return this.requests.filter(
      req => req.data && req.data.frameId === frameId
    );
  }

  /**
   * Get all responses from a specific frame ID
   */
  getResponsesByFrameId(frameId) {
    return this.responses.filter(
      resp => resp.data && resp.data.frameId === frameId
    );
  }

  /**
   * Get requests matching a URL pattern
   */
  getRequestsByUrlPattern(pattern) {
    const regex = new RegExp(pattern, 'i');
    return this.requests.filter(
      req => req.data && req.data.url && regex.test(req.data.url)
    );
  }

  /**
   * Get responses matching a URL pattern
   */
  getResponsesByUrlPattern(pattern) {
    const regex = new RegExp(pattern, 'i');
    return this.responses.filter(
      resp => resp.data && resp.data.url && regex.test(resp.data.url)
    );
  }

  /**
   * Get all POST requests
   */
  getPostRequests() {
    return this.requests.filter(
      req => req.data && req.data.method === 'POST'
    );
  }

  /**
   * Get all unique frame IDs
   */
  getAllFrameIds() {
    const frameIds = new Set();
    
    this.requests.forEach(req => {
      if (req.data && req.data.frameId) {
        frameIds.add(req.data.frameId);
      }
    });
    
    this.responses.forEach(resp => {
      if (resp.data && resp.data.frameId) {
        frameIds.add(resp.data.frameId);
      }
    });
    
    return Array.from(frameIds);
  }

  /**
   * Get all unique domains
   */
  getAllDomains() {
    const domains = new Set();
    
    this.requests.forEach(req => {
      if (req.data && req.data.url) {
        try {
          const url = new URL(req.data.url);
          domains.add(url.hostname);
        } catch (e) {
          // Invalid URL, skip
        }
      }
    });
    
    this.responses.forEach(resp => {
      if (resp.data && resp.data.url) {
        try {
          const url = new URL(resp.data.url);
          domains.add(url.hostname);
        } catch (e) {
          // Invalid URL, skip
        }
      }
    });
    
    return Array.from(domains).sort();
  }

  /**
   * Get responses with JSON bodies
   */
  getJsonResponses() {
    return this.responses.filter(
      resp => resp.data && 
              resp.data.body && 
              (resp.data.mimeType && resp.data.mimeType.includes('json'))
    );
  }

  /**
   * Get API responses with bodies
   */
  getApiResponsesWithBodies() {
    return this.responses.filter(
      resp => resp.data && 
              resp.data.url && 
              resp.data.body &&
              (resp.data.url.includes('/api/') || 
               resp.data.url.includes('api.'))
    );
  }

  /**
   * Extract JSON from string or return object
   */
  safeJsonParse(data) {
    if (!data) return null;
    if (typeof data === 'object') return data;
    try {
      return JSON.parse(data);
    } catch (e) {
      return null;
    }
  }

  /**
   * Recursively search for values in nested objects
   */
  findValueInObject(obj, searchKeys, searchValues = []) {
    const results = [];
    const keys = searchKeys.map(k => k.toLowerCase());
    
    const search = (data, path = '') => {
      if (Array.isArray(data)) {
        data.forEach((item, idx) => search(item, `${path}[${idx}]`));
      } else if (data && typeof data === 'object') {
        for (const [key, value] of Object.entries(data)) {
          const keyLower = key.toLowerCase();
          const fullPath = path ? `${path}.${key}` : key;
          
          // Check if key matches
          if (keys.some(sk => keyLower.includes(sk))) {
            results.push({ key, value, path: fullPath, data });
          }
          
          // Check if value matches search values
          if (searchValues.length > 0 && searchValues.some(sv => 
            String(value).toLowerCase().includes(String(sv).toLowerCase())
          )) {
            results.push({ key, value, path: fullPath, data });
          }
          
          // Recurse
          if (value && (typeof value === 'object' || Array.isArray(value))) {
            search(value, fullPath);
          }
        }
      }
    };
    
    search(obj);
    return results;
  }

  /**
   * ADVANTAGE PLAY: Detect exploitable authentication and access opportunities
   * Identifies tokens, keys, and access mechanisms that may provide strategic advantages
   */
  detectExploitableAccess() {
    const opportunities = [];
    const secretPatterns = [
      { name: 'JWT Token', pattern: /eyJ[A-Za-z0-9-_=]+\.eyJ[A-Za-z0-9-_=]+\.?[A-Za-z0-9-_.+/=]*/g },
      { name: 'API Key', pattern: /(api[_-]?key|apikey)[\s:=]+['"]?([A-Za-z0-9_-]{20,})['"]?/gi },
      { name: 'Bearer Token', pattern: /bearer\s+([A-Za-z0-9\-._~+/]+=*)/gi },
      { name: 'Session ID', pattern: /(session[_-]?id|sessionid)[\s:=]+['"]?([A-Za-z0-9_-]{16,})['"]?/gi },
      { name: 'Access Token', pattern: /(access[_-]?token|accesstoken)[\s:=]+['"]?([A-Za-z0-9_-]{20,})['"]?/gi },
      { name: 'Private Key', pattern: /-----BEGIN\s+(RSA\s+)?PRIVATE\s+KEY-----/gi },
      { name: 'AWS Key', pattern: /AKIA[0-9A-Z]{16}/g },
      { name: 'Password in URL', pattern: /:\/\/[^:]+:([^@]+)@/g }
    ];

    // Check all requests and responses
    [...this.requests, ...this.responses].forEach(item => {
      const url = item.data?.url || '';
      const headers = item.data?.headers || {};
      const body = item.data?.body || '';
      const postData = item.data?.postData || '';
      
      const allText = `${url} ${JSON.stringify(headers)} ${body} ${postData}`;
      
      secretPatterns.forEach(({ name, pattern }) => {
        const matches = allText.match(pattern);
        if (matches) {
          const value = matches[0];
          const exploitability = name.includes('Private Key') || name.includes('Password') ? 'high' : 
                                name.includes('Token') || name.includes('Bearer') ? 'medium' : 'low';
          
          opportunities.push({
            type: 'access_opportunity',
            exploitability: exploitability,
            name: name,
            location: item.data?.url || 'unknown',
            method: item.data?.method || 'N/A',
            preview: value.substring(0, 50) + (value.length > 50 ? '...' : ''),
            potentialUse: `Access mechanism discovered. May enable API access, session reuse, or automated interactions.`,
            strategicValue: exploitability === 'high' ? 'High - Direct access potential' :
                           exploitability === 'medium' ? 'Medium - May enable automation' : 'Low - Limited utility'
          });
        }
      });
    });

    return opportunities;
  }

  /**
   * ADVANTAGE PLAY: Detect potentially exploitable endpoints
   * Identifies endpoints that may be accessible without proper restrictions
   */
  detectExploitableEndpoints() {
    const opportunities = [];
    const insecurePatterns = [
      { pattern: /\/api\/[^\/]+\/admin/i, name: 'Admin endpoint exposed', severity: 'high' },
      { pattern: /\/api\/[^\/]+\/delete/i, name: 'Delete endpoint without auth check', severity: 'high' },
      { pattern: /\/api\/[^\/]+\/reset/i, name: 'Reset endpoint exposed', severity: 'high' },
      { pattern: /\/api\/[^\/]+\/internal/i, name: 'Internal endpoint exposed', severity: 'medium' },
      { pattern: /\/api\/[^\/]+\/debug/i, name: 'Debug endpoint exposed', severity: 'high' },
      { pattern: /\/api\/[^\/]+\/test/i, name: 'Test endpoint exposed', severity: 'low' }
    ];

    // Check for endpoints without authentication headers
    this.requests.forEach(req => {
      const url = req.data?.url || '';
      const headers = req.data?.headers || {};
      const method = req.data?.method || '';
      
      // Check for sensitive endpoints
      insecurePatterns.forEach(({ pattern, name, severity }) => {
        if (pattern.test(url)) {
          // Check if authentication is present
          const hasAuth = headers['authorization'] || 
                         headers['Authorization'] || 
                         headers['x-api-key'] || 
                         headers['X-API-Key'] ||
                         url.includes('token') ||
                         url.includes('auth');
          
          if (!hasAuth && (method === 'POST' || method === 'DELETE' || method === 'PUT')) {
            opportunities.push({
              type: 'endpoint_opportunity',
              exploitability: severity === 'high' ? 'high' : severity === 'medium' ? 'medium' : 'low',
              name: name,
              location: url,
              method: method,
              potentialUse: 'Endpoint may be accessible without authentication. Could enable direct API manipulation.',
              strategicValue: `Potential for ${method} operations without restrictions. Test carefully.`
            });
          }
        }
      });
    });

    // Check for HTTP (non-HTTPS) requests - may enable easier interception/manipulation
    this.requests.forEach(req => {
      const url = req.data?.url || '';
      if (url.startsWith('http://') && !url.startsWith('http://localhost') && !url.startsWith('http://127.0.0.1')) {
        opportunities.push({
          type: 'protocol_opportunity',
          exploitability: 'medium',
          name: 'Unencrypted HTTP endpoint',
          location: url,
          method: req.data?.method || 'N/A',
          potentialUse: 'Unencrypted traffic may be easier to intercept, analyze, or manipulate',
          strategicValue: 'Medium - Easier traffic analysis and potential manipulation'
        });
      }
    });

    return opportunities;
  }

  /**
   * ADVANTAGE PLAY: Detect rate limiting and API exploitation opportunities
   * Identifies endpoints with weak rate limiting that may enable advantage play strategies
   */
  detectApiExploitationOpportunities() {
    const opportunities = [];
    const endpointFrequency = new Map();
    const endpointTimestamps = new Map();

    // Track endpoint call frequency
    this.requests.forEach(req => {
      const url = req.data?.url || '';
      const timestamp = new Date(req.timestamp || Date.now()).getTime();
      
      if (!endpointFrequency.has(url)) {
        endpointFrequency.set(url, []);
        endpointTimestamps.set(url, []);
      }
      
      endpointFrequency.get(url).push(req);
      endpointTimestamps.get(url).push(timestamp);
    });

    // Check for endpoints called excessively (potential rate limiting issues)
    endpointFrequency.forEach((calls, url) => {
      if (calls.length > 50) { // Threshold for excessive calls
        const timestamps = endpointTimestamps.get(url);
        const timeSpan = Math.max(...timestamps) - Math.min(...timestamps);
        const callsPerSecond = calls.length / (timeSpan / 1000);
        
        if (callsPerSecond > 10) { // More than 10 calls per second
          opportunities.push({
            type: 'rate_limit_opportunity',
            exploitability: 'high',
            name: 'High-frequency endpoint access',
            location: url,
            method: calls[0].data?.method || 'N/A',
            potentialUse: `Endpoint allows ${callsPerSecond.toFixed(2)} calls/sec. May enable rapid-fire strategies, bonus hunting, or automated play.`,
            strategicValue: 'High - Weak rate limiting enables advantage play techniques',
            callFrequency: callsPerSecond.toFixed(2) + ' calls/sec',
            totalCalls: calls.length
          });
        }
      }
    });

    // Check for endpoints that accept user input without validation
    this.requests.forEach(req => {
      const url = req.data?.url || '';
      const postData = req.data?.postData || '';
      const body = req.data?.body || '';
      
      // Check for SQL injection patterns in requests
      const sqlPatterns = [/'(\s|%27)(\s|%27)(or|and)(\s|%27)/gi, /union.*select/gi, /;.*drop/gi];
      const input = `${postData} ${body}`.toLowerCase();
      
      // Note: We're not flagging SQL injection as an opportunity - that's beyond reasonable advantage play
      // This section can be used to detect if the site accepts unusual input patterns
    });

    return opportunities;
  }

  /**
   * ADVANTAGE PLAY: Detect valuable information exposure
   * Identifies responses that reveal game mechanics, algorithms, or strategic data
   */
  detectValuableInformation() {
    const opportunities = [];
    const sensitivePatterns = [
      { pattern: /(password|pwd|pass)[\s:=]+['"]?([^'"]{3,})['"]?/gi, name: 'Password in response', severity: 'critical' },
      { pattern: /(email|e-mail)[\s:=]+['"]?([^'"]+@[^'"]+)['"]?/gi, name: 'Email in response', severity: 'medium' },
      { pattern: /(ssn|social[\s-]?security)[\s:=]+['"]?([0-9-]{9,})['"]?/gi, name: 'SSN in response', severity: 'critical' },
      { pattern: /(credit[\s-]?card|card[\s-]?number)[\s:=]+['"]?([0-9\s-]{13,})['"]?/gi, name: 'Credit card in response', severity: 'critical' },
      { pattern: /(internal[\s-]?error|stack[\s-]?trace|exception)/gi, name: 'Error details exposed', severity: 'medium' },
      { pattern: /(database|db)[\s:=]+['"]?([^'"]+)['"]?/gi, name: 'Database info exposed', severity: 'high' },
      { pattern: /(file[\s-]?path|directory)[\s:=]+['"]?([^'"]+)['"]?/gi, name: 'File path exposed', severity: 'medium' }
    ];

    this.responses.forEach(resp => {
      const body = resp.data?.body || '';
      const headers = JSON.stringify(resp.data?.headers || {});
      const allText = `${body} ${headers}`;
      
      sensitivePatterns.forEach(({ pattern, name, severity }) => {
        if (pattern.test(allText)) {
          const exploitability = severity === 'critical' ? 'high' : severity === 'high' ? 'medium' : 'low';
          opportunities.push({
            type: 'information_opportunity',
            exploitability: exploitability,
            name: name,
            location: resp.data?.url || 'unknown',
            method: 'RESPONSE',
            potentialUse: 'Response contains valuable data that may reveal game mechanics, user data, or system information',
            strategicValue: exploitability === 'high' ? 'High - May reveal exploitable game mechanics' :
                           exploitability === 'medium' ? 'Medium - Useful strategic information' : 'Low - Limited value'
          });
        }
      });
    });

    return opportunities;
  }

  /**
   * ADVANTAGE PLAY: Comprehensive exploitable opportunities analysis
   * Identifies all potential advantages, access opportunities, and exploitable patterns
   */
  performAdvantageAnalysis() {
    const accessOpportunities = this.detectExploitableAccess();
    const endpointOpportunities = this.detectExploitableEndpoints();
    const apiOpportunities = this.detectApiExploitationOpportunities();
    const infoOpportunities = this.detectValuableInformation();
    
    const allOpportunities = [
      ...accessOpportunities,
      ...endpointOpportunities,
      ...apiOpportunities,
      ...infoOpportunities
    ];

    // Calculate advantage score (how exploitable is this site?)
    const exploitabilityScores = { high: 10, medium: 5, low: 2 };
    const advantageScore = allOpportunities.reduce((score, opp) => {
      return score + (exploitabilityScores[opp.exploitability] || 0);
    }, 0);

    // Group by exploitability
    const byExploitability = {
      high: allOpportunities.filter(o => o.exploitability === 'high'),
      medium: allOpportunities.filter(o => o.exploitability === 'medium'),
      low: allOpportunities.filter(o => o.exploitability === 'low')
    };

    return {
      totalOpportunities: allOpportunities.length,
      advantageScore: advantageScore,
      byExploitability: byExploitability,
      opportunities: allOpportunities,
      summary: {
        accessOpportunities: accessOpportunities.length,
        endpointOpportunities: endpointOpportunities.length,
        apiOpportunities: apiOpportunities.length,
        informationOpportunities: infoOpportunities.length
      }
    };
  }

  /**
   * Extract all API endpoints discovered
   */
  extractApiEndpoints() {
    const endpoints = new Map();
    
    this.requests.forEach(req => {
      const url = req.data?.url || '';
      try {
        const urlObj = new URL(url);
        const path = urlObj.pathname;
        const method = req.data?.method || 'GET';
        const key = `${method} ${path}`;
        
        if (!endpoints.has(key)) {
          endpoints.set(key, {
            method: method,
            path: path,
            fullUrl: url,
            domain: urlObj.hostname,
            hasAuth: !!(req.data?.headers?.authorization || req.data?.headers?.Authorization),
            requestCount: 0,
            sampleRequest: req
          });
        }
        
        endpoints.get(key).requestCount++;
      } catch (e) {
        // Invalid URL
      }
    });
    
    return Array.from(endpoints.values()).sort((a, b) => b.requestCount - a.requestCount);
  }

  /**
   * Extract authentication and session data
   */
  extractAuthData() {
    const authData = {
      tokens: [],
      sessions: [],
      cookies: [],
      apiKeys: []
    };
    
    this.requests.forEach(req => {
      const headers = req.data?.headers || {};
      const url = req.data?.url || '';
      const body = this.safeJsonParse(req.data?.postData || req.data?.body);
      
      // Extract tokens from headers
      if (headers.authorization || headers.Authorization) {
        const authHeader = headers.authorization || headers.Authorization;
        if (authHeader.startsWith('Bearer ')) {
          authData.tokens.push({
            type: 'Bearer Token',
            location: 'Header',
            endpoint: url,
            preview: authHeader.substring(0, 30) + '...',
            fullValue: authHeader
          });
        }
      }
      
      // Extract from body
      if (body) {
        const tokenFields = ['token', 'accessToken', 'access_token', 'authToken', 'auth_token', 'jwt'];
        tokenFields.forEach(field => {
          const found = this.findValueInObject(body, [field]);
          found.forEach(f => {
            if (f.value && typeof f.value === 'string' && f.value.length > 10) {
              authData.tokens.push({
                type: 'Token',
                location: `Body.${f.path}`,
                endpoint: url,
                preview: f.value.substring(0, 30) + '...',
                fullValue: f.value
              });
            }
          });
        });
      }
    });
    
    return authData;
  }

  /**
   * Enhanced game extraction with comprehensive field detection
   */
  extractGameCatalog() {
    const categories = this.categorizeData();
    const games = [];
    const seenIds = new Set();

    // Extract from responses
    categories.gameSelection.responses.forEach(resp => {
      const body = resp.data?.body;
      if (!body) return;

      const data = this.safeJsonParse(body);
      if (data) {
        const extracted = this.extractGamesFromData(data);
        extracted.forEach(game => {
          const gameId = game.id || game.gameId || game.masterCasinoGameId || game.name || '';
          if (gameId && !seenIds.has(gameId)) {
            seenIds.add(gameId);
            games.push(this.enrichGameData(game));
          }
        });
      }
    });

    // Also extract from requests (some games might be in request bodies)
    categories.gameSelection.requests.forEach(req => {
      const postData = req.data?.postData;
      const body = req.data?.body;
      const data = this.safeJsonParse(postData || body);
      
      if (data) {
        const extracted = this.extractGamesFromData(data);
        extracted.forEach(game => {
          const gameId = game.id || game.gameId || game.masterCasinoGameId || game.name || '';
          if (gameId && !seenIds.has(gameId)) {
            seenIds.add(gameId);
            games.push(this.enrichGameData(game));
          }
        });
      }
    });

    return games;
  }

  /**
   * Enrich game data with extracted fields
   */
  enrichGameData(game) {
    const enriched = { ...game };
    
    // Extract RTP
    enriched.extractedRTP = this.extractRTP(game);
    
    // Extract bet limits
    enriched.minBet = this.extractBetLimit(game, 'min');
    enriched.maxBet = this.extractBetLimit(game, 'max');
    
    // Extract volatility
    enriched.volatility = game.volatility || game.vol || game.volatilityLevel || null;
    
    // Extract game features
    enriched.features = this.extractGameFeatures(game);
    
    // Extract categories
    enriched.categories = this.extractGameCategories(game);
    
    // Extract provider info
    enriched.provider = game.provider || game.providerName || game.masterCasinoProvider?.name || game.providerId || null;
    enriched.providerId = game.providerId || game.masterCasinoProvider?.id || null;
    
    // Extract game status
    enriched.status = game.status || game.isActive !== false ? 'active' : 'inactive';
    enriched.isAvailable = game.isAvailable !== false && game.status !== 'coming_soon';
    
    // Extract jackpot info
    enriched.hasJackpot = !!(game.jackpot || game.hasJackpot || game.jackpotAmount);
    enriched.jackpotAmount = game.jackpotAmount || game.jackpot || null;
    
    return enriched;
  }

  /**
   * Extract bet limits from game data
   */
  extractBetLimit(game, type) {
    const minKeys = ['minBet', 'min_bet', 'minimumBet', 'minimum_bet', 'betMin', 'bet_min'];
    const maxKeys = ['maxBet', 'max_bet', 'maximumBet', 'maximum_bet', 'betMax', 'bet_max'];
    const keys = type === 'min' ? minKeys : maxKeys;
    
    for (const key of keys) {
      if (game[key] !== undefined && game[key] !== null) {
        return typeof game[key] === 'number' ? game[key] : parseFloat(game[key]);
      }
    }
    
    // Check nested structures
    if (game.betLimits) {
      const limit = game.betLimits[type === 'min' ? 'min' : 'max'];
      if (limit !== undefined) return typeof limit === 'number' ? limit : parseFloat(limit);
    }
    
    return null;
  }

  /**
   * Extract game features
   */
  extractGameFeatures(game) {
    const features = [];
    const featureIndicators = {
      'free_spins': ['freeSpins', 'free_spins', 'freespins', 'hasFreeSpins'],
      'bonus_rounds': ['bonusRounds', 'bonus_rounds', 'hasBonus', 'bonusRound'],
      'multiplier': ['multiplier', 'multipliers', 'hasMultiplier'],
      'wild': ['wild', 'wildSymbol', 'hasWild'],
      'scatter': ['scatter', 'scatterSymbol', 'hasScatter'],
      'progressive': ['progressive', 'progressiveJackpot', 'hasProgressive'],
      'autoplay': ['autoplay', 'autoPlay', 'hasAutoplay']
    };
    
    for (const [feature, keys] of Object.entries(featureIndicators)) {
      if (keys.some(key => game[key] === true || (typeof game[key] === 'string' && game[key].toLowerCase() === 'true'))) {
        features.push(feature);
      }
    }
    
    return features;
  }

  /**
   * Extract game categories
   */
  extractGameCategories(game) {
    const categories = [];
    const categoryFields = ['category', 'categories', 'type', 'gameType', 'genre', 'tags'];
    
    categoryFields.forEach(field => {
      if (game[field]) {
        if (Array.isArray(game[field])) {
          categories.push(...game[field]);
        } else {
          categories.push(game[field]);
        }
      }
    });
    
    return [...new Set(categories)];
  }

  /**
   * Recursively extract games from data structure
   */
  extractGamesFromData(data, gamesList = []) {
    if (Array.isArray(data)) {
      data.forEach(item => this.extractGamesFromData(item, gamesList));
    } else if (typeof data === 'object' && data !== null) {
      const gameIndicators = ['id', 'gameid', 'name', 'gamename', 'provider', 'rtp', 'volatility', 
                             'masterCasinoGameId', 'gameId', 'gameName'];
      const keys = Object.keys(data).map(k => k.toLowerCase());
      
      if (gameIndicators.some(ind => keys.includes(ind.toLowerCase()))) {
        gamesList.push(data);
      }

      Object.values(data).forEach(value => {
        this.extractGamesFromData(value, gamesList);
      });
    }

    return gamesList;
  }

  /**
   * Enhanced purchase package extraction with value calculations
   */
  extractPurchasePackages() {
    const categories = this.categorizeData();
    const packages = [];
    const seenIds = new Set();

    // Extract from responses
    categories.purchasing.responses.forEach(resp => {
      const body = resp.data?.body;
      if (!body) return;

      const data = this.safeJsonParse(body);
      if (data) {
        const extracted = this.extractPackagesFromData(data);
        extracted.forEach(pkg => {
          const pkgId = pkg.id || pkg.packageId || String(pkg.price || '') + String(pkg.gcAmount || '');
          if (pkgId && !seenIds.has(pkgId)) {
            seenIds.add(pkgId);
            packages.push(this.enrichPackageData(pkg));
          }
        });
      }
    });

    // Also extract from requests
    categories.purchasing.requests.forEach(req => {
      const postData = req.data?.postData;
      const body = req.data?.body;
      const data = this.safeJsonParse(postData || body);
      
      if (data) {
        const extracted = this.extractPackagesFromData(data);
        extracted.forEach(pkg => {
          const pkgId = pkg.id || pkg.packageId || String(pkg.price || '') + String(pkg.gcAmount || '');
          if (pkgId && !seenIds.has(pkgId)) {
            seenIds.add(pkgId);
            packages.push(this.enrichPackageData(pkg));
          }
        });
      }
    });

    return packages;
  }

  /**
   * Enrich package data with calculated values
   */
  enrichPackageData(pkg) {
    const enriched = { ...pkg };
    
    // Extract coin amounts
    enriched.gcAmount = pkg.gcAmount || pkg.gc_amount || pkg.goldCoins || pkg.gold_coins || 
                       pkg.coins || pkg.amount || pkg.quantity || 0;
    enriched.scAmount = pkg.scAmount || pkg.sc_amount || pkg.sweepCoins || pkg.sweep_coins || 0;
    
    // Extract price
    enriched.price = pkg.price || pkg.cost || pkg.amount || pkg.value || 0;
    
    // Extract bonus
    enriched.bonus = pkg.bonus || pkg.bonusAmount || pkg.bonus_amount || 0;
    enriched.bonusPercent = pkg.bonusPercent || pkg.bonus_percent || 
                           (enriched.bonus && enriched.gcAmount ? (enriched.bonus / enriched.gcAmount * 100) : 0);
    
    // Calculate value metrics
    if (enriched.price > 0 && enriched.gcAmount > 0) {
      enriched.coinsPerDollar = enriched.gcAmount / enriched.price;
      enriched.dollarPerCoin = enriched.price / enriched.gcAmount;
    } else {
      enriched.coinsPerDollar = 0;
      enriched.dollarPerCoin = 0;
    }
    
    // Extract currency
    enriched.currency = pkg.currency || pkg.currencyCode || 'USD';
    
    // Extract package tier/level
    enriched.tier = pkg.tier || pkg.level || pkg.packageTier || null;
    
    // Extract discount/promotion info
    enriched.discount = pkg.discount || pkg.discountPercent || pkg.discount_percent || 0;
    enriched.isPromotion = !!(pkg.isPromotion || pkg.promotion || pkg.specialOffer || pkg.isSpecial);
    
    // Extract payment methods if available
    enriched.paymentMethods = pkg.paymentMethods || pkg.payment_methods || [];
    
    return enriched;
  }

  /**
   * Recursively extract packages from data structure
   */
  extractPackagesFromData(data, packagesList = []) {
    if (Array.isArray(data)) {
      data.forEach(item => this.extractPackagesFromData(item, packagesList));
    } else if (typeof data === 'object' && data !== null) {
      const packageIndicators = ['package', 'coin', 'price', 'amount', 'goldcoin', 'gold-coin',
                                'bonus', 'discount', 'quantity', 'purchase', 'pack'];
      const keys = Object.keys(data).map(k => k.toLowerCase());
      
      if (packageIndicators.some(ind => keys.includes(ind.toLowerCase()))) {
        if (['price', 'amount', 'cost', 'value'].some(key => key in data) ||
            ['gcAmount', 'gc_amount', 'goldCoins', 'coins'].some(key => key in data)) {
          packagesList.push(data);
        }
      }

      Object.values(data).forEach(value => {
        this.extractPackagesFromData(value, packagesList);
      });
    }

    return packagesList;
  }

  /**
   * Calculate Expected Value (EV) for a package considering game RTP
   * EV = (Coins * RTP) - Cost
   */
  calculatePackageEV(pkg, averageRTP = 0.96) {
    if (!pkg.price || !pkg.gcAmount) return null;
    
    const totalCoins = pkg.gcAmount + (pkg.bonus || 0);
    const expectedReturn = totalCoins * averageRTP;
    const ev = expectedReturn - pkg.price;
    const evPercent = (ev / pkg.price) * 100;
    
    return {
      totalCoins: totalCoins,
      expectedReturn: expectedReturn,
      ev: ev,
      evPercent: evPercent,
      houseEdge: (1 - averageRTP) * 100,
      playerEdge: -evPercent // Negative EV means house edge
    };
  }

  /**
   * Strategic analysis: Best value packages with EV calculations
   */
  analyzePackageValue(packages, averageGameRTP = 0.96) {
    if (packages.length === 0) return null;
    
    // Filter packages with valid price and coin data
    const validPackages = packages.filter(p => p.price > 0 && p.gcAmount > 0);
    
    if (validPackages.length === 0) return null;
    
    // Calculate EV for each package
    const packagesWithEV = validPackages.map(pkg => {
      const ev = this.calculatePackageEV(pkg, averageGameRTP);
      return { ...pkg, ev: ev };
    });
    
    // Sort by EV (best EV first, but also consider coins per dollar for bonus hunting)
    const sortedByEV = [...packagesWithEV].sort((a, b) => {
      if (a.ev && b.ev) {
        return b.ev.ev - a.ev.ev; // Higher EV is better
      }
      return (b.coinsPerDollar || 0) - (a.coinsPerDollar || 0);
    });
    
    // Also sort by coins per dollar for bonus hunting strategies
    const sortedByValue = [...packagesWithEV].sort((a, b) => {
      return (b.coinsPerDollar || 0) - (a.coinsPerDollar || 0);
    });
    
    return {
      bestEV: sortedByEV[0],
      bestValue: sortedByValue[0],
      worstValue: sortedByValue[sortedByValue.length - 1],
      averageValue: validPackages.reduce((sum, p) => sum + (p.coinsPerDollar || 0), 0) / validPackages.length,
      averageEV: packagesWithEV.filter(p => p.ev).reduce((sum, p) => sum + (p.ev.ev || 0), 0) / packagesWithEV.filter(p => p.ev).length,
      recommendations: sortedByEV.slice(0, 5).map((pkg, idx) => ({
        rank: idx + 1,
        package: pkg,
        reason: idx === 0 ? 'Best Expected Value' : 
                pkg.bonusPercent > 15 ? 'High bonus + good EV' : 
                pkg.coinsPerDollar > sortedByValue[0].coinsPerDollar * 0.9 ? 'Best value for bonus hunting' :
                'Competitive EV'
      }))
    };
  }

  /**
   * Calculate game EV and house edge
   */
  calculateGameEV(game) {
    if (!game.extractedRTP) return null;
    
    const rtp = game.extractedRTP;
    const houseEdge = (1 - rtp) * 100;
    const playerEdge = (rtp - 1) * 100; // Negative means house advantage
    
    return {
      rtp: rtp,
      rtpPercent: rtp * 100,
      houseEdge: houseEdge,
      playerEdge: playerEdge,
      isPositiveEV: false, // Casino games are never truly +EV without bonuses
      recommendation: houseEdge < 3 ? 'Low house edge - Good for advantage play' :
                     houseEdge < 5 ? 'Moderate house edge' : 'Higher house edge - Consider bonuses'
    };
  }

  /**
   * Strategic analysis: Game recommendations with EV focus
   */
  analyzeGameStrategy(games) {
    if (games.length === 0) return null;
    
    // Games with RTP
    const gamesWithRTP = games.filter(g => g.extractedRTP !== null && g.extractedRTP > 0);
    
    // Calculate EV for each game
    const gamesWithEV = gamesWithRTP.map(game => {
      const ev = this.calculateGameEV(game);
      return { ...game, ev: ev };
    });
    
    // Sort by RTP (highest first) - lower house edge
    const sortedByRTP = [...gamesWithEV].sort((a, b) => {
      return (b.extractedRTP || 0) - (a.extractedRTP || 0);
    });
    
    // High RTP games (>= 95%) - best for advantage play
    const highRTPGames = sortedByRTP.filter(g => (g.extractedRTP || 0) >= 0.95);
    
    // Very high RTP games (>= 97%) - excellent for advantage play
    const veryHighRTPGames = sortedByRTP.filter(g => (g.extractedRTP || 0) >= 0.97);
    
    // Low volatility games (if available) - better for bankroll management
    const lowVolGames = games.filter(g => {
      const vol = g.volatility || '';
      return vol && (vol.toString().toLowerCase().includes('low') || vol === 1);
    });
    
    // Games with low min bet - good for testing and low-risk play
    const lowMinBetGames = gamesWithEV.filter(g => g.minBet && g.minBet <= 0.10).sort((a, b) => {
      return (b.extractedRTP || 0) - (a.extractedRTP || 0);
    });
    
    // Best overall games (high RTP + low min bet) - ideal for advantage play
    const bestOverallGames = gamesWithEV
      .filter(g => g.extractedRTP >= 0.95 && g.minBet && g.minBet <= 1.00)
      .sort((a, b) => {
        // Sort by RTP first, then by min bet
        if (Math.abs((b.extractedRTP || 0) - (a.extractedRTP || 0)) > 0.01) {
          return (b.extractedRTP || 0) - (a.extractedRTP || 0);
        }
        return (a.minBet || 999) - (b.minBet || 999);
      });
    
    // Calculate average RTP for EV calculations
    const averageRTP = gamesWithRTP.length > 0 
      ? gamesWithRTP.reduce((sum, g) => sum + (g.extractedRTP || 0), 0) / gamesWithRTP.length
      : 0.96;
    
    return {
      topRTPGames: sortedByRTP.slice(0, 10),
      highRTPCount: highRTPGames.length,
      veryHighRTPCount: veryHighRTPGames.length,
      lowVolatilityGames: lowVolGames.slice(0, 10),
      lowMinBetGames: lowMinBetGames.slice(0, 10),
      bestOverallGames: bestOverallGames.slice(0, 10),
      averageRTP: averageRTP,
      recommendations: {
        bestRTP: sortedByRTP[0] || null,
        bestLowVol: lowVolGames[0] || null,
        bestValue: bestOverallGames[0] || sortedByRTP.find(g => g.minBet && g.minBet < 1) || sortedByRTP[0] || null,
        bestForAdvantagePlay: bestOverallGames[0] || highRTPGames[0] || null
      }
    };
  }

  /**
   * Extract balance and wallet information
   */
  extractBalanceData() {
    const balances = [];
    const categories = this.categorizeData();
    
    categories.gameplay.responses.forEach(resp => {
      const body = resp.data?.body;
      if (!body) return;
      
      const data = this.safeJsonParse(body);
      if (data) {
        // Look for balance fields
        const balanceFields = ['balance', 'wallet', 'goldCoins', 'gold_coins', 'gcBalance', 
                              'sweepCoins', 'sweep_coins', 'scBalance', 'coins', 'totalBalance'];
        
        balanceFields.forEach(field => {
          const found = this.findValueInObject(data, [field]);
          found.forEach(f => {
            if (typeof f.value === 'number' && f.value >= 0) {
              balances.push({
                type: field,
                value: f.value,
                timestamp: resp.timestamp,
                endpoint: resp.data?.url,
                currency: data.currency || 'coins'
              });
            }
          });
        });
      }
    });
    
    return balances;
  }

  /**
   * Categorize data into actionable categories
   */
  categorizeData() {
    const categories = {
      gameplay: { requests: [], responses: [] },
      purchasing: { requests: [], responses: [] },
      gameSelection: { requests: [], responses: [] },
      authentication: { requests: [], responses: [] },
      other: { requests: [], responses: [] }
    };

    // Gameplay patterns
    const gameplayKeywords = ['bet', 'win', 'play', 'spin', 'round', 'game/play', 'game/result',
                            'balance', 'wallet', 'get-wallet', 'game-state', 'session', 'wager'];
    const gameplayUrls = ['/bet', '/win', '/play', '/spin', '/game/play', '/game/result',
                         '/balance', '/wallet', '/get-wallet', '/wager'];

    // Purchasing patterns
    const purchasingKeywords = ['purchase', 'buy', 'package', 'coin', 'goldcoin', 'gold-coin',
                               'sweep', 'deposit', 'payment', 'checkout', 'cart', 'transaction'];
    const purchasingUrls = ['/purchase', '/buy', '/package', '/packages', '/coin', '/deposit',
                           '/payment', '/checkout', '/cart', '/transaction'];

    // Game selection patterns
    const gameSelectionKeywords = ['game', 'catalog', 'library', 'list', 'games', 'launch-game',
                                   'provider', 'category', 'filter', 'search'];
    const gameSelectionUrls = ['/games', '/catalog', '/library', '/game/list', '/launch-game',
                              '/provider', '/category'];

    // Authentication patterns
    const authKeywords = ['auth', 'login', 'token', 'session', 'signin', 'sign-in', 'register'];
    const authUrls = ['/auth', '/login', '/token', '/session', '/signin', '/register'];

    // Categorize requests
    this.requests.forEach(req => {
      const url = (req.data?.url || '').toLowerCase();
      let categorized = false;

      if (gameplayKeywords.some(kw => url.includes(kw)) || gameplayUrls.some(pattern => url.includes(pattern))) {
        categories.gameplay.requests.push(req);
        categorized = true;
      } else if (purchasingKeywords.some(kw => url.includes(kw)) || purchasingUrls.some(pattern => url.includes(pattern))) {
        categories.purchasing.requests.push(req);
        categorized = true;
      } else if (gameSelectionKeywords.some(kw => url.includes(kw)) || gameSelectionUrls.some(pattern => url.includes(pattern))) {
        categories.gameSelection.requests.push(req);
        categorized = true;
      } else if (authKeywords.some(kw => url.includes(kw)) || authUrls.some(pattern => url.includes(pattern))) {
        categories.authentication.requests.push(req);
        categorized = true;
      }

      if (!categorized) {
        categories.other.requests.push(req);
      }
    });

    // Categorize responses
    this.responses.forEach(resp => {
      const url = (resp.data?.url || '').toLowerCase();
      const body = resp.data?.body || '';
      const bodyStr = String(body).toLowerCase();
      let categorized = false;

      if (gameplayKeywords.some(kw => url.includes(kw)) || gameplayUrls.some(pattern => url.includes(pattern))) {
        categories.gameplay.responses.push(resp);
        categorized = true;
      } else if (purchasingKeywords.some(kw => url.includes(kw)) || purchasingUrls.some(pattern => url.includes(pattern))) {
        categories.purchasing.responses.push(resp);
        categorized = true;
      } else if (gameSelectionKeywords.some(kw => url.includes(kw)) || gameSelectionUrls.some(pattern => url.includes(pattern)) ||
                 this.isGameCatalogResponse(resp)) {
        categories.gameSelection.responses.push(resp);
        categorized = true;
      } else if (authKeywords.some(kw => url.includes(kw)) || authUrls.some(pattern => url.includes(pattern))) {
        categories.authentication.responses.push(resp);
        categorized = true;
      }

      if (!categorized) {
        categories.other.responses.push(resp);
      }
    });

    return categories;
  }

  /**
   * Check if response contains game catalog data
   */
  isGameCatalogResponse(response) {
    const body = response.data?.body;
    if (!body) return false;

    try {
      const data = this.safeJsonParse(body);
      if (!data) return false;
      
      const gameKeys = ['games', 'gameList', 'catalog', 'library', 'items', 'data'];
      const gameIndicators = ['id', 'name', 'gameId', 'gameName', 'provider', 'rtp', 'masterCasinoGameId'];

      if (Array.isArray(data) && data.length > 0) {
        const firstItem = data[0];
        if (typeof firstItem === 'object' && firstItem !== null) {
          const keys = Object.keys(firstItem).map(k => k.toLowerCase());
          if (gameIndicators.some(ind => keys.includes(ind.toLowerCase()))) {
            return true;
          }
        }
      }

      if (typeof data === 'object' && data !== null) {
        for (const key of gameKeys) {
          if (data[key] && Array.isArray(data[key]) && data[key].length > 0) {
            const firstItem = data[key][0];
            if (typeof firstItem === 'object' && firstItem !== null) {
              const keys = Object.keys(firstItem).map(k => k.toLowerCase());
              if (gameIndicators.some(ind => keys.includes(ind.toLowerCase()))) {
                return true;
              }
            }
          }
        }
      }
    } catch (e) {
      // Not JSON or parse error
    }

    return false;
  }

  /**
   * Extract RTP from game data
   */
  extractRTP(gameData) {
    const rtpKeys = ['rtp', 'returnToPlayer', 'return_to_player', 'payout', 'payoutRate', 
                    'returnRate', 'return_rate', 'RTP'];
    
    // Check direct keys
    for (const key of rtpKeys) {
      if (key in gameData) {
        const value = gameData[key];
        if (typeof value === 'number') {
          return value > 1.0 ? value / 100.0 : value;
        } else if (typeof value === 'string') {
          const cleaned = value.replace('%', '').replace(/\s/g, '').trim();
          const rtp = parseFloat(cleaned);
          if (!isNaN(rtp)) {
            return rtp > 1.0 ? rtp / 100.0 : rtp;
          }
        }
      }
    }
    
    // Check nested structures
    if (gameData.moreDetails && gameData.moreDetails.RTP) {
      const rtp = parseFloat(gameData.moreDetails.RTP);
      if (!isNaN(rtp)) {
        return rtp > 1.0 ? rtp / 100.0 : rtp;
      }
    }
    
    if (gameData.details && gameData.details.rtp) {
      const rtp = parseFloat(gameData.details.rtp);
      if (!isNaN(rtp)) {
        return rtp > 1.0 ? rtp / 100.0 : rtp;
      }
    }
    
    return null;
  }

  /**
   * Analyze gameplay data
   */
  analyzeGameplayData(gameplayData) {
    const findings = [];
    if (gameplayData.requests.length > 0) {
      findings.push(`Found ${gameplayData.requests.length} gameplay-related requests`);
    }
    if (gameplayData.responses.length > 0) {
      findings.push(`Found ${gameplayData.responses.length} gameplay-related responses`);
    }
    const balanceResponses = gameplayData.responses.filter(r => {
      const url = (r.data?.url || '').toLowerCase();
      return url.includes('balance') || url.includes('wallet');
    });
    if (balanceResponses.length > 0) {
      findings.push(`Identified ${balanceResponses.length} balance/wallet API endpoints`);
    }
    return findings;
  }

  /**
   * Analyze purchasing data
   */
  analyzePurchasingData(purchasingData, packages) {
    const findings = [];
    if (packages.length > 0) {
      findings.push(`Discovered ${packages.length} purchase packages`);
    }
    if (purchasingData.requests.length > 0) {
      findings.push(`Found ${purchasingData.requests.length} purchase-related requests`);
    }
    return findings;
  }

  /**
   * Analyze game selection data
   */
  analyzeGameSelectionData(gameSelectionData, games) {
    const findings = [];
    if (games.length > 0) {
      findings.push(`Discovered ${games.length} games in catalog`);
    }
    return findings;
  }

  /**
   * Generate comprehensive analysis with security and strategic insights
   */
  generateComprehensiveAnalysis() {
    const categorized = this.categorizeData();
    const games = this.extractGameCatalog();
    const packages = this.extractPurchasePackages();
    
    // Advantage analysis (exploitable opportunities)
    const advantageAnalysis = this.performAdvantageAnalysis();
    
    // API endpoint discovery
    const apiEndpoints = this.extractApiEndpoints();
    
    // Authentication data
    const authData = this.extractAuthData();
    
    // Balance data
    const balanceData = this.extractBalanceData();
    
    // Strategic analysis with EV focus
    const gameStrategyAnalysis = this.analyzeGameStrategy(games);
    const averageGameRTP = gameStrategyAnalysis?.averageRTP || 0.96;
    const packageValueAnalysis = this.analyzePackageValue(packages, averageGameRTP);

    // Extract game insights
    const gameInsights = {
      totalGames: games.length,
      gamesWithRTP: [],
      gamesByProvider: {},
      highRTPGames: [],
      gamesByVolatility: {},
      gamesWithBetLimits: []
    };

    games.forEach(game => {
      const rtp = game.extractedRTP;
      if (rtp) {
        gameInsights.gamesWithRTP.push(game);
        if (rtp >= 0.95) {
          gameInsights.highRTPGames.push(game);
        }
      }

      const provider = game.provider || game.providerName || game.masterCasinoProvider?.name || game.providerId;
      if (provider) {
        if (!gameInsights.gamesByProvider[provider]) {
          gameInsights.gamesByProvider[provider] = [];
        }
        gameInsights.gamesByProvider[provider].push(game);
      }

      const volatility = game.volatility || game.vol;
      if (volatility) {
        const volKey = String(volatility);
        if (!gameInsights.gamesByVolatility[volKey]) {
          gameInsights.gamesByVolatility[volKey] = [];
        }
        gameInsights.gamesByVolatility[volKey].push(game);
      }
      
      if (game.minBet || game.maxBet) {
        gameInsights.gamesWithBetLimits.push(game);
      }
    });

    return {
      summary: {
        totalRequests: this.requests.length,
        totalResponses: this.responses.length,
        captureStart: this.logData.captureStart,
        captureEnd: this.logData.captureEnd,
        captureDuration: this.getCaptureDuration()
      },
      advantageAnalysis: advantageAnalysis,
      apiEndpoints: apiEndpoints,
      authData: authData,
      gameplayData: {
        requests: categorized.gameplay.requests.length,
        responses: categorized.gameplay.responses.length,
        balanceData: balanceData,
        keyFindings: this.analyzeGameplayData(categorized.gameplay)
      },
      purchasingData: {
        requests: categorized.purchasing.requests.length,
        responses: categorized.purchasing.responses.length,
        packages: packages,
        valueAnalysis: packageValueAnalysis,
        keyFindings: this.analyzePurchasingData(categorized.purchasing, packages)
      },
      gameSelectionData: {
        requests: categorized.gameSelection.requests.length,
        responses: categorized.gameSelection.responses.length,
        discoveredGames: games,
        gameInsights: gameInsights,
        strategyAnalysis: gameStrategyAnalysis,
        keyFindings: this.analyzeGameSelectionData(categorized.gameSelection, games)
      }
    };
  }

  /**
   * Generate summary statistics
   */
  getSummary() {
    const frameIds = this.getAllFrameIds();
    const domains = this.getAllDomains();
    const postRequests = this.getPostRequests();
    const jsonResponses = this.getJsonResponses();
    
    return {
      totalRequests: this.requests.length,
      totalResponses: this.responses.length,
      uniqueFrames: frameIds.length,
      uniqueDomains: domains.length,
      postRequests: postRequests.length,
      jsonResponses: jsonResponses.length,
      captureDuration: this.getCaptureDuration()
    };
  }

  /**
   * Get capture duration in seconds
   */
  getCaptureDuration() {
    if (!this.logData.captureStart || !this.logData.captureEnd) {
      return null;
    }
    
    const start = new Date(this.logData.captureStart);
    const end = new Date(this.logData.captureEnd);
    return Math.round((end - start) / 1000);
  }
}

// Export for Node.js
if (typeof module !== 'undefined' && module.exports) {
  module.exports = NetworkAnalyzer;
}

// For Chrome extension popups - MUST assign to window
// This MUST execute for the extension to work
if (typeof window !== 'undefined') {
  window.NetworkAnalyzer = NetworkAnalyzer;
  console.log('NetworkAnalyzer assigned to window');
} else {
  console.error('window is undefined! This should not happen in a popup.');
}
