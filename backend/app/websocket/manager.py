import logging
from typing import List
from fastapi import WebSocket

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class ConnectionManager:
    def __init__(self):
        # Store active websocket connections
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        """Accept connection and add to active client pool."""
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(f"New client connected. Total clients: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        """Remove disconnected websocket client."""
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
            logger.info(f"Client disconnected. Total clients: {len(self.active_connections)}")

    async def broadcast(self, message: dict):
        """Broadcast a message as JSON to all connected clients."""
        logger.info(f"Broadcasting telemetry: {message} to {len(self.active_connections)} clients")
        disconnected_clients = []
        
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except Exception as e:
                logger.warning(f"Error sending message to client: {e}. Scheduling for cleanup.")
                disconnected_clients.append(connection)

        # Cleanup failed connections
        for connection in disconnected_clients:
            self.disconnect(connection)

# Singleton manager instance to be shared across services and routes
manager = ConnectionManager()
