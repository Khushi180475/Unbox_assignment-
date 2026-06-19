import asyncio
import random
import logging
from app.database.session import SessionLocal
from app.models.speed import SpeedData
from app.websocket.manager import manager

logger = logging.getLogger(__name__)

async def start_speed_generator():
    """
    Simulates a speed sensor telemetry stream.
    Saves to the database every 1 second, and broadcasts the event in real-time.
    Resilient to database connectivity drops and restarts.
    """
    logger.info("Initializing speed generator service...")
    
    previous_speed = 0.0
    db_initialized = False
    
    while True:
        db = None
        try:
            db = SessionLocal()
            
            # On initial startup or reconnection, try to fetch the last recorded speed
            if not db_initialized:
                # Dynamically create tables if they do not exist (handles DB startup lag)
                from app.database.session import Base, engine
                Base.metadata.create_all(bind=engine)
                
                last_record = db.query(SpeedData).order_by(SpeedData.id.desc()).first()
                if last_record:
                    previous_speed = last_record.speed
                    logger.info(f"Speed generator resumed from last logged database speed: {previous_speed:.2f} km/h")
                else:
                    logger.info("No speed history found. Initializing speed generator at 0.0 km/h")
                db_initialized = True

            # Calculate new speed using random-walk algorithm
            speed_delta = random.uniform(-8.0, 8.0)
            new_speed = previous_speed + speed_delta
            new_speed = max(0.0, min(120.0, new_speed)) # Clamp between 0 and 120 km/h

            # Robotics telemetry metadata: flag as WARNING if speed is excessively high
            status = "ACTIVE"
            if new_speed >= 100.0:
                status = "WARNING"
            elif new_speed < 1.0:
                # Optional: when vehicle is completely stationary, flag status as IDLE
                status = "IDLE"
                
            new_record = SpeedData(speed=new_speed, sensor_status=status)
            db.add(new_record)
            db.commit()
            db.refresh(new_record)
            
            # Update previous speed state
            previous_speed = new_speed
            
            # Broadcast the new record immediately to all websocket clients
            payload = new_record.to_dict()
            await manager.broadcast(payload)
            
            # Clean up db connection
            db.close()
            db = None
            
            # Simulate a 1-second telemetry interval
            await asyncio.sleep(1.0)
            
        except Exception as e:
            logger.error(f"Database/Generator connection error: {e}. Attempting recovery in 5s...")
            db_initialized = False
            if db:
                try:
                    db.close()
                except Exception:
                    pass
            # Backoff for 5 seconds on DB disconnects
            await asyncio.sleep(5.0)
