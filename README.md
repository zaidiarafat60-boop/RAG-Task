# Enterprise Multi-Tenant RAG Knowledge Platform

A production-ready **Retrieval-Augmented Generation (RAG)** web application enabling organizations to upload internal documents (PDF, TXT, MD, CSV), index them using **Google Gemini Embeddings**, and query company knowledge with grounded answers and verified source citations.

## Architecture & Tech Stack
- **Frontend:** React 19, Vite, Tailwind CSS, Axios, Lucide Icons
- **Backend:** Node.js, Express.js, Multer, `pdf-parse` v2, JWT & RBAC Middleware
- **Database & Vector Store:** MongoDB Atlas (Mongoose v9) with `organizationId`-isolated Cosine Similarity retrieval
- **AI Models:** Google Gemini API (`gemini-embedding-001` for vector embeddings, `gemini-3.5-flash-lite` for grounded answer generation)
- **DevOps:** Multi-stage Dockerfiles, Docker Compose, and GitHub Actions CI/CD

## Quick Start (Local Development)

### 1. Backend Setup
```bash
cd backend
npm install
# Add PORT=5000, MONGO_URI, JWT_SECRET, GEMINI_API_KEY in backend/.env
npm run dev