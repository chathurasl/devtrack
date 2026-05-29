# DevTrack - Feature Specifications

DevTrack is a robust developer evaluation and tracking system designed to streamline the performance review process. Below is a detailed breakdown of the application's core features.

---

## 👥 Role-Based Access Control

The application supports different tiers of administrative access to ensure data security and privacy.

- **Super Admin:** Has global visibility. Can view, manage, and evaluate all developers across the entire organization.
- **Standard Admin:** Has restricted visibility. Can only view and evaluate developers that are explicitly assigned to their `admin_id`.

---

## 📊 Overview Dashboard

The dashboard acts as the central hub for team performance metrics, calculating all data dynamically based on the selected period.

- **KPI Cards:** Instantly view the Total Developers, the Average Score of the team, and the Total Issues Logged.
- **Top Performers (Leaderboard):** Displays the top 5 highest-scoring developers for the selected period to highlight excellent performance.
- **Needs Improvement:** Displays the lowest-scoring developers who may require additional support or training.
- **Issue Breakdown Analytics:** A visual progress-bar chart that aggregates all logged mistakes and displays the most frequent issue types (e.g., Code Quality, Missed Deadlines), helping managers identify systemic problems.
- **Period Filter:** All dashboard statistics can be filtered by specific Evaluation Periods (e.g., "April 2026") or viewed as an "All Time" aggregate. 

---

## 👨‍💻 Developer Management

Admins can manage their roster of developers with ease.

- **Add/Edit Developers:** Create new developer profiles by specifying their Name and Role/Type (Frontend, Backend, Fullstack).
- **Profile Deletion:** Safely remove a developer. *(Note: This cascades and also deletes their evaluation history).*
- **Starting Score:** Every developer starts with a baseline score of 100.

---

## 📝 Evaluation & Mistake Logging

The core tracking engine allows admins to log both positive and negative evaluations that impact a developer's dynamic score.

- **Pre-defined Categories:** Quickly log issues under standardized categories:
  - Code Quality/Mistake
  - Missed Deadline
  - Communication
  - Client Feedback
  - Release Delay
  - Master Branch Conflict
  - Other
- **Custom Deductions:** Assign a specific point deduction (e.g., -5, -10) for each logged issue based on severity.
- **Reporter Tracking:** The system securely records *who* logged the issue (the Admin's email/name) to maintain an audit trail.
- **Edit/Delete Logs:** Admins can retroactively edit descriptions or point deductions, and the developer's score will automatically recalculate.

---

## 📅 Evaluation Periods

The system calculates scores dynamically based on structured monthly cycles rather than standard calendar months.

- **Cycle Definition:** An evaluation period runs from the **21st of the previous month to the 20th of the current month**.
- **Dynamic Scoring:** A developer's score is calculated in real-time as `100 - (Sum of Deductions in the selected period)`. This ensures that a developer's score resets appropriately at the start of a new evaluation cycle, while still preserving their historical logs.
