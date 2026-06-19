FROM node:20-slim

WORKDIR /app

# Copy dependency configuration
COPY package.json .

# Install dependencies
RUN npm install --legacy-peer-deps

# Copy the source files
COPY . .

# Expose Vite development port
EXPOSE 5173

# Start development server with host configuration
CMD ["npm", "run", "dev"]
