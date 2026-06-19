import asyncio
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from app.database.session import engine, Base
from app.api.routes import router as api_router
from app.websocket.manager import manager
from app.services.generator import start_speed_generator

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger(__name__)

# Track the background generator task so we can cancel it on shutdown
generator_task = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Lifespan events manager for FastAPI.
    Handles database migrations and initializes the background speed simulation.
    """
    global generator_task
    logger.info("Starting up FastAPI Speedometer backend...")
    
    # Run migrations/table creation
    try:
        logger.info("Initializing database tables...")
        Base.metadata.create_all(bind=engine)
        logger.info("Database tables initialized successfully.")
    except Exception as e:
        logger.critical(f"Database initialization failed: {e}. Main service will start, but endpoints may fail.")
        
    # Start the speed generator background service
    generator_task = asyncio.create_task(start_speed_generator())
    
    yield # Server runs here
    
    # Shutdown logic
    logger.info("Shutting down FastAPI Speedometer backend...")
    if generator_task:
        generator_task.cancel()
        try:
            await generator_task
        except asyncio.CancelledError:
            logger.info("Speed generator background task cancelled successfully.")

app = FastAPI(
    title="Real-Time Speedometer API",
    description="Backend service and WebSocket broadcast system for speed telemetry",
    version="1.0.0",
    lifespan=lifespan
)

# Enable CORS for frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, restrict to actual domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routes
app.include_router(api_router)

# WebSocket endpoint
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """WebSocket endpoint to broadcast live speed events to clients."""
    await manager.connect(websocket)
    try:
        while True:
            # Maintain connection, handle ping/pong frame exchanges, or client frames
            # Wait for client data (though we don't expect any client-sent text)
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        logger.error(f"WebSocket client communication error: {e}")
        manager.disconnect(websocket)
