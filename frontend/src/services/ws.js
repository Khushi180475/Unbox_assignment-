/**
 * WebSocket client wrapper for handling live speed telemetry connection.
 * Features auto-reconnection with exponential backoff.
 */
export class SpeedWebSocketClient {
  constructor(url, onMessage, onStatusChange) {
    this.url = url;
    this.onMessage = onMessage;
    this.onStatusChange = onStatusChange;
    this.ws = null;
    this.reconnectTimeout = null;
    this.shouldReconnect = true;
    this.reconnectInterval = 1000; // Initial retry interval: 1s
    this.maxReconnectInterval = 15000; // Clamped to 15s max
  }

  connect() {
    this.shouldReconnect = true;
    this.onStatusChange("CONNECTING");
    console.log(`Connecting WebSocket to: ${this.url}`);
    
    try {
      this.ws = new WebSocket(this.url);
      
      this.ws.onopen = () => {
        console.log("WebSocket connection established.");
        this.onStatusChange("CONNECTED");
        this.reconnectInterval = 1000; // Reset backoff timer
      };
      
      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.onMessage(data);
        } catch (err) {
          console.error("Failed to parse incoming WebSocket message:", err);
        }
      };
      
      this.ws.onclose = (event) => {
        console.warn(`WebSocket connection closed: ${event.reason || 'No reason specified'} (code: ${event.code})`);
        this.onStatusChange("DISCONNECTED");
        if (this.shouldReconnect) {
          this.scheduleReconnect();
        }
      };
      
      this.ws.onerror = (error) => {
        console.error("WebSocket transport error:", error);
        // Note: browser onclose is guaranteed to fire after onerror, trigger reconnect there.
      };
    } catch (err) {
      console.error("WebSocket connection initialization error:", err);
      this.onStatusChange("DISCONNECTED");
      this.scheduleReconnect();
    }
  }

  scheduleReconnect() {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }
    
    console.log(`Reconnecting WebSocket in ${(this.reconnectInterval / 1000).toFixed(1)} seconds...`);
    this.reconnectTimeout = setTimeout(() => {
      this.connect();
    }, this.reconnectInterval);
    
    // Exponential backoff multiplier
    this.reconnectInterval = Math.min(this.reconnectInterval * 1.5, this.maxReconnectInterval);
  }

  disconnect() {
    console.log("Disconnecting WebSocket client manually...");
    this.shouldReconnect = false;
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.onStatusChange("DISCONNECTED");
  }
}

/**
 * Returns the resolved default websocket endpoint matching the frontend host.
 */
export function getDefaultWsUrl() {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const hostname = window.location.hostname || 'localhost';
  // Backend runs on port 8000
  return `${protocol}//${hostname}:8000/ws`;
}
