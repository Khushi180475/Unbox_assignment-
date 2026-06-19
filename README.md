# Real-Time Speedometer Telemetry Dashboard

A high-performance, containerized, real-time robotics-inspired telemetry dashboard. Speed sensor data is simulated via an asynchronous Python service, persisted to a MySQL database, and broadcast instantly to a React frontend dashboard via WebSockets.

---

## Technical Architecture

```mermaid
graph TD
    subgraph Docker Network [speedometer-network]
        
        subgraph db_container [MySQL Container: 'db']
            MySQL[(MySQL Database)]
        end

        subgraph backend_container [FastAPI Container: 'backend']
            Generator[Speed Sensor Simulator]
            FastAPI[FastAPI Web Server]
            WSManager[WebSocket Manager]
            
            Generator -->|1. Write to DB| MySQL
            Generator -->|2. Trigger broadcast| WSManager
        end

        subgraph frontend_container [React Container: 'frontend']
            React[React App]
            Gauge[Speedometer Gauge]
            Chart[Live Speed Chart]
            ConnectionIndicator[Status Monitor]
            
            WSManager -->|3. WebSocket Stream| React
            React -->|Update UI| Gauge & Chart & ConnectionIndicator
            React -->|REST GET /api/history| FastAPI
            FastAPI -->|Query DB| MySQL
        end
    end
```

### Real-Time Event-Driven Data Flow
The architecture is structured as a database-driven event pipeline:
1. **Sensor Simulator (Speed Generator)**: An asynchronous service running inside the backend container. It simulates a vehicle speedometer using a continuous random-walk algorithm, storing the value and metadata in the MySQL database every `1.0` second.
2. **Backend Detection**: On each successful database write, the simulator pushes the newly created record model directly to the **WebSocket Connection Manager**.
3. **WebSocket Broadcast**: The Connection Manager immediately serializes and broadcasts the speed event JSON packet to all active WebSocket client channels.
4. **Frontend Update**: The React app receives the WebSocket frame, immediately driving the speedometer dial, appending the record to the sliding historical charts, and updating active metrics (Average, Max, Min, and Trend).

---

## Architectural Decisions: Why WebSockets?

For telemetry systems where status updates are frequent (e.g. sub-second cycles), traditional HTTP Polling presents critical drawbacks. We selected **WebSockets** for this system based on the following engineering metrics:
* **Low Latency**: WebSockets operate over a single TCP connection, eliminating the `TCP 3-way handshake` overhead and HTTP request/response headers for every package. Telemetry frames are delivered in sub-milliseconds.
* **Minimal Network Overhead**: A WebSocket frame header is only `2 to 10 bytes`, compared to several hundred bytes for an HTTP header (cookies, User-Agents, etc.). For a 1-second telemetry rate, this prevents waste of server bandwidth.
* **Bi-directional Stream**: Simplifies the addition of two-way robotics control (e.g., sending throttle/brake commands back to the sensor generator) in the future.
* **Client Battery & CPU Efficiency**: The client keeps a passive socket open and handles push messages event-driven rather than continually running fetch polling loops which waste client CPU cycles.

---

## Project Directory Structure

```text
root/
├── .env                  # Configuration environments file
├── docker-compose.yml    # Docker services orchestration compose file
│
├── backend/
│   ├── app/
│   │   ├── api/          # REST API Router endpoints
│   │   ├── database/     # SQLAlchemy connection session configurations
│   │   ├── models/       # Database schemas & ORM models
│   │   ├── services/     # Sensor simulation background thread worker
│   │   ├── websocket/    # Live WebSocket connection manager
│   │   └── main.py       # FastAPI application entrypoint
│   ├── Dockerfile
│   └── requirements.txt
│
└── frontend/
    ├── src/
    │   ├── components/   # React visual display components
    │   ├── pages/        # Dashboard layout pages
    │   ├── services/     # WebSocket client handlers
    │   ├── App.jsx       # Root router component
    │   ├── index.css     # CSS Custom Variables design system
    │   └── main.jsx
    ├── index.html
    ├── vite.config.js
    ├── Dockerfile
    └── package.json
```

---

## Setup & Execution Guide

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed on Windows, macOS, or Linux.
- [Docker Compose](https://docs.docker.com/compose/) v2.0+ (comes bundled with Docker Desktop).

### 1. Configuration
The application is configured using a `.env` file at the root. A default configuration is provided:
```env
DB_HOST=db
DB_PORT=3306
DB_NAME=speedometer_db
DB_USER=speed_user
DB_PASSWORD=speed_password
DB_ROOT_PASSWORD=speed_root_password
```

### 2. Launching the Services
Boot up the MySQL database, FastAPI backend, and React frontend containers using a single command:
```bash
docker-compose up --build
```
*Note: The FastAPI container waits automatically for the MySQL container's healthcheck to pass (`healthy`) before executing migrations and starting up.*

### 3. Service Access Locations
Once the containers are running, you can access the services:
- **Frontend Dashboard**: [http://localhost:5173](http://localhost:5173)
- **FastAPI REST API Docs (Swagger)**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **FastAPI Healthcheck**: [http://localhost:8000/health](http://localhost:8000/health)
- **MySQL Direct Access**: Port `3306`

---

## API Documentation

### 1. Health Status
`GET /health`
* **Description**: Returns operational check of API, DB, and socket subscribers.
* **Response (200 OK)**:
  ```json
  {
    "status": "healthy",
    "database": "connected",
    "websocket_clients": 2
  }
  ```
* **Response (503 Service Unavailable)**: Database is down.

### 2. Current Speed
`GET /api/current-speed`
* **Description**: Returns the most recent speedometer record.
* **Response (200 OK)**:
  ```json
  {
    "id": 101,
    "speed": 68.45,
    "sensor_status": "ACTIVE",
    "timestamp": "2026-06-17T18:20:30Z"
  }
  ```

### 3. Historical Telemetry Log
`GET /api/history`
* **Description**: Returns the last 50 speed logs in ascending chronological order (useful for chart pre-population).
* **Response (200 OK)**: Array of speed log objects.

### 4. WebSocket Feed
`WS /ws`
* **Description**: Streams the JSON data package containing speedometer velocity and metadata every second.
* **Payload**:
  ```json
  {
    "id": 102,
    "speed": 74.21,
    "sensor_status": "ACTIVE",
    "timestamp": "2026-06-17T18:20:31Z"
  }
  ```

---

## Database Schema Model
The table is automatically generated by SQLAlchemy on start.

### Table: `speed_data`
| Field | Type | Attributes | Description |
| :--- | :--- | :--- | :--- |
| `id` | INT | Primary Key, Auto-increment | Row unique identifier |
| `speed` | FLOAT | Not Null | Simulated speed (0.0 to 120.0 km/h) |
| `sensor_status` | VARCHAR(20) | Not Null, Default: "ACTIVE" | Status metadata (`ACTIVE`, `WARNING`, `IDLE`) |
| `created_at` | TIMESTAMP | Indexed | Automatically populated write time |
