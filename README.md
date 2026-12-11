# Smart Campus – College Infrastructure Management System

**Smart Campus** is a web-based college infrastructure management and complaint management platform designed to streamline campus maintenance, improve communication between departments, and ensure efficient resolution of infrastructure-related issues.

The application provides a centralized platform where students and faculty members can register complaints and track their progress, while administrators, department coordinators, and technicians can manage, assign, monitor, and resolve reported issues through dedicated dashboards.

---

## Key Features

### 1. Authentication and Role-Based Access Control
- Secure user authentication using Firebase Authentication.
- Role-based access for different categories of users.
- Dedicated dashboards based on assigned roles.
- Institutional email-based access for students and faculty.
- Separate access privileges for Admins, Coordinators, and Technicians.

### 2. Complaint Management System
- Users can submit infrastructure-related complaints through the application.
- Complaints are stored and managed centrally.
- Complaints are routed for departmental handling.
- Users can track the status of their submitted complaints.
- Coordinators can view and manage complaints assigned to their departments.

### 3. Admin Dashboard
- Centralized administrative dashboard.
- Department management and configuration.
- Management of departmental coordinators and technicians.
- Overview and monitoring of complaint management activities.
- Administrative access to the platform's management functionalities.

### 4. Coordinator Dashboard
- Dedicated dashboard for department coordinators.
- View complaints relevant to their departments.
- Manage complaints and assign technicians.
- Monitor complaint progress.
- Update and coordinate the resolution process.

### 5. Technician Dashboard
- View assigned maintenance tasks.
- Access complaint details.
- Update the status of assigned tasks.
- Add resolution notes after completing assigned work.

### 6. Complaint Tracking
- Students and faculty can track their registered complaints.
- Complaint status updates provide visibility into the resolution process.
- Resolution notes help maintain transparency in complaint handling.

---

## Technology Stack

| Component | Technology | Purpose |
|---|---|---|
| Frontend | React.js | User interface development |
| Programming Language | TypeScript | Type-safe application development |
| Build Tool | Vite | Frontend development and build |
| Styling | CSS | Application styling |
| Backend | Node.js | Server-side runtime |
| API Framework | Express.js | Backend API development |
| Database | Firebase Firestore | Data storage and management |
| Authentication | Firebase Authentication | User authentication |
| Firebase Integration | Firebase Admin SDK | Server-side Firebase operations |
| Additional Backend Integration | Supabase | Backend service integration |

---

## Project Architecture

The application follows a frontend-backend architecture.

### Frontend
The frontend is developed using React, TypeScript, and Vite. It provides role-specific dashboards and interfaces for complaint registration, management, assignment, and tracking.

### Backend
The backend is built using Node.js, Express.js, and TypeScript. It handles server-side operations and provides API endpoints for application functionality.

### Database and Authentication
Firebase is used for authentication and Firestore-based data management. Firebase Admin SDK supports server-side integration.

Supabase is also integrated into the backend configuration.

---

## Project Structure

```text
Smart-Campus/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── lib/
│   │   └── ...
│   ├── public/
│   ├── .env.example
│   └── ...
│
├── backend/
│   ├── src/
│   ├── .env.example
│   └── ...
│
├── ai-service/
│   └── README.md
│
├── package.json
├── README.md
└── ...
```

*Note: Individual folders and files may vary depending on the current source-code version.*

---

## Installation and Setup

### Prerequisites

Make sure the following tools are installed:

- Node.js 20 or newer
- npm 10 or newer
- Git
- Visual Studio Code (recommended)

### Step 1: Clone the Repository

```bash
git clone https://github.com/your-username/smart-campus.git
```

Navigate to the project directory:

```bash
cd smart-campus
```

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Configure Environment Variables

Create the required environment files.

For the backend:

```bash
cp backend/.env.example backend/.env
```

For the frontend:

```bash
cp frontend/.env.example frontend/.env.local
```

Add the required Firebase and Supabase configuration values to the respective files.

**Firebase Admin Configuration:**

1. Open your Firebase Console.
2. Navigate to Project Settings.
3. Open the Service Accounts section.
4. Generate a new private key.
5. Save the downloaded file as:

```text
backend/service-account.json
```

6. Configure the credentials path in `backend/.env`:

```env
GOOGLE_APPLICATION_CREDENTIALS=./service-account.json
```

Never upload service-account credentials or private API keys to GitHub.

### Step 4: Start the Application

Run the development server:

```bash
npm run dev
```

Alternatively, run the frontend and backend separately:

**Backend:**

```bash
npm run dev:backend
```

**Frontend:**

```bash
npm run dev:frontend
```

### Step 5: Access the Application

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend Health Check | http://localhost:5000/api/health |

---

## Current Implementation Status

The following functionalities have been implemented and tested during development:

- Firebase authentication and role-based login.
- Admin, Coordinator, Technician, and institutional user access.
- Complaint registration and departmental routing.
- Coordinator-level complaint visibility.
- Technician assignment.
- Complaint status updates.
- Resolution notes.
- Complaint tracking for students and faculty.
- Admin department management.
- Dedicated Coordinator Dashboard.
- Backend health-check endpoint.

---

## Future Scope

The project can be further enhanced with the following functionalities:

1. **AI-Powered Complaint Classification:** Integrate Gemini API to automatically analyze complaints and identify the appropriate department.
2. **Image-Based Complaint Analysis:** Allow users to upload images of infrastructure problems and use AI to assist with complaint classification.
3. **Smart Infrastructure Monitoring:** Integrate CCTV cameras and IoT devices to identify infrastructure-related issues automatically.
4. **Inspection Management:** Introduce scheduled infrastructure inspections and digital inspection reports.
5. **Analytics Dashboard:** Generate insights into complaint frequency, departmental performance, resolution time, and maintenance trends.
6. **Automated Notifications:** Implement real-time notifications regarding complaint assignments, status changes, and resolutions.

---

## Security Considerations

- Sensitive environment variables must remain local.
- Firebase service-account credentials must never be committed to the repository.
- API keys and server-side secrets must not be exposed in frontend code.
- Firebase Authentication and database security rules should be configured appropriately.
- Access to administrative functionalities should remain restricted to authorized users.

---

## Project Objective

The primary objective of Smart Campus is to create a centralized, transparent, and efficient campus infrastructure management system.

By digitizing complaint registration, departmental coordination, technician assignments, and maintenance tracking, the platform aims to reduce manual intervention, improve accountability, and enhance the overall campus maintenance process.

---

**Project:** Smart Campus  
**Category:** Web Application | College Infrastructure Management  
**Frontend:** React.js, TypeScript, Vite  
**Backend:** Node.js, Express.js, TypeScript  
**Database:** Firebase Firestore  
