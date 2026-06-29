# HR Portal

A comprehensive HR management system for employee management, leave requests, and payroll processing.

## Features

- **Dashboard**: Overview of key HR metrics
- **Employee Management**: Add, edit, and delete employee records
- **Leave Requests**: Submit and manage leave requests with approval workflow
- **Payroll**: Track and process payroll entries

## Tech Stack

### Backend
- Node.js with Express.js
- JSON file-based data storage
- RESTful API

### Frontend
- React 18 with Vite
- React Router for navigation
- TailwindCSS for styling
- Lucide React for icons
- Axios for API calls

## Setup Instructions

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn

### Installation

1. Install dependencies for both backend and frontend:
```bash
npm run install-all
```

2. Start the application:
```bash
npm run dev
```

This will start:
- Backend server on http://localhost:5000
- Frontend development server on http://localhost:3000

### Manual Setup (Alternative)

If you prefer to install separately:

1. Install backend dependencies:
```bash
npm install
```

2. Install frontend dependencies:
```bash
cd client
npm install
cd ..
```

3. Start backend:
```bash
npm run server
```

4. Start frontend (in a new terminal):
```bash
npm run client
```

## Usage

1. Open your browser and navigate to http://localhost:3000
2. Use the navigation menu to access different sections:
   - **Dashboard**: View overview statistics
   - **Employees**: Manage employee records
   - **Leave Requests**: Submit and approve/reject leave requests
   - **Payroll**: Add and process payroll entries

## API Endpoints

### Employees
- GET `/api/employees` - Get all employees
- POST `/api/employees` - Create new employee
- PUT `/api/employees/:id` - Update employee
- DELETE `/api/employees/:id` - Delete employee

### Leave Requests
- GET `/api/leave-requests` - Get all leave requests
- POST `/api/leave-requests` - Create new leave request
- PUT `/api/leave-requests/:id` - Update leave request status

### Payroll
- GET `/api/payroll` - Get all payroll entries
- POST `/api/payroll` - Create new payroll entry
- PUT `/api/payroll/:id` - Update payroll entry status

## Data Storage

Data is stored in JSON files in the `server/data` directory:
- `employees.json` - Employee records
- `leave-requests.json` - Leave request records
- `payroll.json` - Payroll entries

## Development

The project uses:
- `nodemon` for hot-reloading the backend
- `vite` for hot-reloading the frontend
- `concurrently` to run both servers simultaneously
