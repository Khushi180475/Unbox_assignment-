from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import text
from typing import List, Dict, Any

from app.database.session import get_db
from app.models.speed import SpeedData
from app.websocket.manager import manager

router = APIRouter()

@router.get("/api/current-speed", response_model=Dict[str, Any])
def get_current_speed(db: Session = Depends(get_db)):
    """Fetch the latest speed telemetry record."""
    record = db.query(SpeedData).order_by(SpeedData.id.desc()).first()
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="No speed data records found."
        )
    return record.to_dict()

@router.get("/api/history", response_model=List[Dict[str, Any]])
def get_speed_history(db: Session = Depends(get_db)):
    """Fetch the last 50 speed records in chronological (ascending) order."""
    records = db.query(SpeedData).order_by(SpeedData.id.desc()).limit(50).all()
    # Reverse so they are in ascending (chronological) order for the line chart
    return [record.to_dict() for record in reversed(records)]

@router.get("/health", response_model=Dict[str, Any])
def health_check(db: Session = Depends(get_db)):
    """
    Check the health status of the FastAPI backend, its active database connectivity,
    and active WebSocket subscriber count.
    """
    health_status = {
        "status": "healthy",
        "database": "connected",
        "websocket_clients": len(manager.active_connections)
    }
    
    try:
        # Ping the database to ensure connection is live
        db.execute(text("SELECT 1"))
    except Exception as e:
        health_status["status"] = "unhealthy"
        health_status["database"] = "disconnected"
        # Return 503 Service Unavailable if database is down
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=health_status
        )
        
    return health_status
