# DevTrack - Developer Evaluation & Tracking System

DevTrack is a full-stack, comprehensive tracking application designed for team leads and administrators to manage, evaluate, and monitor developer performance over time. It features a stunning glassmorphism user interface and provides powerful insights through real-time dashboards.

## 🚀 Features

- **Dynamic Statistics Dashboard:** Gain instant insights with KPI cards, Top Performers leaderboards, "Needs Improvement" lists, and visual progress bars showing an exact breakdown of the most common issues.
- **Period-Based Filtering:** Evaluations are tracked by month (running from the 21st of the previous month to the 20th of the current month). The dashboard and developer views dynamically calculate scores based on your selected period.
- **Developer Profiles:** Manage your team members, track their roles (Frontend, Backend, Fullstack), and monitor their ongoing performance scores.
- **Detailed Evaluation Logs:** Log specific issues (e.g., Code Quality, Missed Deadline, Release Delay) with custom point deductions. 
- **Role-Based Access Control:** Secure JWT authentication. Super Admins have full visibility across all developers, while standard Admins are securely restricted to managing only their assigned team members.
- **Beautiful UI/UX:** A rich, dark-themed aesthetic with custom CSS glassmorphism, smooth micro-animations, and modern visual feedback.

## 💻 Tech Stack

### Frontend
- **Framework:** React.js (via Vite)
- **Styling:** Vanilla CSS (CSS Variables, Grid, Flexbox, Glassmorphism techniques)
- **Routing:** Conditional React State-based routing for a seamless single-page experience.

### Backend
- **Framework:** Node.js with Express.js
- **Database:** SQLite3 (Serverless, self-contained SQL database)
- **Authentication:** JSON Web Tokens (JWT) & bcrypt for password hashing
- **CORS:** Enabled for cross-origin requests

## 🛠️ Local Setup & Installation

### 1. Start the Backend Server
1. Open your terminal and navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Node server:
   ```bash
   npm start
   ```
   *The backend server will run on `http://localhost:3001` and automatically initialize the SQLite database.*

### 2. Start the Frontend Development Server
1. Open a new terminal window and navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   *The frontend will be available at `http://localhost:5173`.*

## 🌍 Production Deployment

### Frontend 
1. Configure your production API URL in `frontend/.env.production`:
   ```env
   VITE_API_BASE=/api
   ```
2. Build the optimized application:
   ```bash
   npm run build
   ```
3. Upload the contents of the `frontend/dist` folder to your public-facing web directory (e.g., `/home/username/devtrack`).

### Backend 
1. Upload the `backend` folder to a secure, private location on your server (e.g., `/home/username/devtrack-backend`).
2. Run `npm install` on the server.
3. Use a process manager like **PM2** to keep the backend running persistently:
   ```bash
   pm2 start index.js --name "devtrack-api"
   ```
4. **Reverse Proxy:** Configure Nginx or Apache to proxy all requests from `yourdomain.com/api` to `http://localhost:3001`.

## 🔒 Security Notes
- Ensure that the `.env` files and the SQLite `database.sqlite` file are never exposed to the public internet.
- The `JWT_SECRET` in the backend should ideally be moved to an environment variable in production.
