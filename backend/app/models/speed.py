from sqlalchemy import Column, Integer, Float, String, DateTime
from sqlalchemy.sql import func
from app.database.session import Base

class SpeedData(Base):
    __tablename__ = "speed_data"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    speed = Column(Float, nullable=False)
    sensor_status = Column(String(20), nullable=False, default="ACTIVE")
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)

    def to_dict(self):
        """Helper to serialize model database records to dictionary."""
        timestamp_str = None
        if self.created_at:
            if self.created_at.tzinfo is None:
                timestamp_str = self.created_at.isoformat() + "Z"
            else:
                timestamp_str = self.created_at.isoformat()
        return {
            "id": self.id,
            "speed": round(self.speed, 2),
            "sensor_status": self.sensor_status,
            "timestamp": timestamp_str
        }

