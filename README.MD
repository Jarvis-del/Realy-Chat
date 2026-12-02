<div align="center">

# 💬 Relay Chat

### A real-time MERN chat platform with group messaging, voice notes, reactions & live presence

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/atlas)
[![Socket.io](https://img.shields.io/badge/Socket.io-4-010101?logo=socket.io&logoColor=white)](https://socket.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

[Live Demo](#) · [Report a Bug](#) · [Features](#-features) · [Getting Started](#-getting-started)

</div>

---

## 📖 About

Relay Chat is a full-stack real-time messaging platform built on the MERN stack. It started as a 1-on-1 chat app and has grown into a small WhatsApp-style product: group conversations, emoji reactions, threaded replies, voice notes, granular presence, and live browser notifications — all running over a single Socket.io connection with a clean Express/MongoDB backend.

This isn't just a CRUD app with a chat UI bolted on. Messages are delivered over WebSocket rooms (not polling), presence is tracked server-side, uploads are streamed to Cloudinary, and every real-time event is scoped so two people (or a group of ten) only ever see updates meant for them.

## ✨ Features

### Messaging
- 🔐 Custom JWT authentication (httpOnly cookies, no third-party auth provider)
- ⚡ Real-time 1-on-1 messaging over Socket.io
- 👥 **Group chats** — create a group with multiple members, admin-managed membership (add/remove), real-time delivery to every member's socket room
- 💬 **Reply / quote a message** — quoted preview shown above the input and inline in the reply bubble
- 😄 **Emoji reactions** — quick-react with 👍❤️😂😮😢🙏, one reaction per user, live-synced to every participant
- 🎤 **Voice messages** — record, preview, and send voice notes straight from the browser (`MediaRecorder` API), played back inline
- 🖼️ Image sharing via Cloudinary
- 🟢 **Granular presence** — live online indicator plus a WhatsApp-style "Last seen 5 minutes ago" for offline users
- 🔔 **Browser-tab notifications** — desktop notifications for messages in conversations you're not currently viewing, with a one-click toggle
- 🔊 Sound effects for messages and keystrokes (toggleable)

### Platform
- 📨 Welcome emails on signup (Resend)
- 🚦 API rate-limiting & bot protection (Arcjet)
- 🧱 MongoDB + Mongoose for persistence
- 🧠 Zustand for frontend state management
- 🎨 Tailwind CSS + DaisyUI component styling
- 🚀 Single-service deployment — Express serves the built React app, no separate frontend host needed

## 📸 Screenshots

> Screenshots aren't checked in yet — run the app locally (see below), capture your own, and drop them in `frontend/public/screenshots/`. Suggested shots to grab:

| Screen | Suggested filename |
|---|---|
| Login / signup | `screenshots/auth.png` |
| 1-on-1 chat with reactions & reply | `screenshots/dm-chat.png` |
| Group chat with multiple members | `screenshots/group-chat.png` |
| Create group modal | `screenshots/create-group.png` |
| Voice message recording/playback | `screenshots/voice-message.png` |
| Browser notification | `screenshots/notification.png` |

Once added, swap this table for something like:

```md
<p align="center">
  <img src="frontend/public/screenshots/dm-chat.png" width="45%" />
  <img src="frontend/public/screenshots/group-chat.png" width="45%" />
</p>
```

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph Client["React + Vite (Zustand)"]
        UI[Chat UI]
        Store[Zustand Stores]
    end

    subgraph Server["Express + Socket.io"]
        API[REST API]
        WS[Socket.io Server]
        Rooms[("Per-user & per-group rooms")]
    end

    DB[(MongoDB Atlas)]
    Cloud[(Cloudinary)]
    Mail[(Resend)]
    AJ[(Arcjet)]

    UI <--> Store
    Store <--> API
    Store <-. WebSocket .-> WS
    API --> AJ
    API --> DB
    API --> Cloud
    API --> Mail
    WS <--> Rooms
    Rooms --> DB
```

Key real-time design points:
- Every user's socket joins a personal room on connect, plus a room per group they belong to
- New messages, reactions, group membership changes, and presence updates are emitted only to the relevant room(s) — not broadcast globally
- REST endpoints handle persistence and validation; Socket.io handles fan-out to connected clients

## 🧰 Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS, DaisyUI, Zustand, React Router, Axios, Socket.io-client, Lucide Icons, React Hot Toast |
| Backend | Node.js, Express, MongoDB, Mongoose, Socket.io, JWT, bcryptjs |
| Infra / Services | Cloudinary (media uploads), Resend (transactional email), Arcjet (rate limiting & bot protection) |

## 🚀 Getting Started

### Prerequisites
- Node.js 20+
- A MongoDB connection string (local or [MongoDB Atlas](https://www.mongodb.com/atlas) free tier)
- Free accounts for [Cloudinary](https://cloudinary.com/), [Resend](https://resend.com/), and [Arcjet](https://arcjet.com/)

### 1. Clone & install

```bash
git clone <your-repo-url>
cd relay-chat
npm run build   # installs both backend & frontend deps and builds the frontend
```

Or install each side individually during development:

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure environment variables

Create `backend/.env`:

```env
PORT=3000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_access_token_secret
JWT_REFRESH_SECRET=your_different_refresh_token_secret
NODE_ENV=development
CLIENT_URL=http://localhost:5173

RESEND_API_KEY=your_resend_api_key
EMAIL_FROM=onboarding@resend.dev
EMAIL_FROM_NAME=Relay Chat

CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

ARCJET_KEY=your_arcjet_key
ARCJET_ENV=development
```

### 3. Run it

```bash
# terminal 1
cd backend && npm run dev

# terminal 2
cd frontend && npm run dev
```

Open `http://localhost:5173`. Sign up two accounts (or use an incognito window) to test real-time messaging.

## 🌐 Deployment

This repo ships with a root `package.json` that builds the frontend and lets Express serve it from the same origin as the API — so it deploys as a **single web service**, no separate frontend host required.

1. Push to GitHub
2. Spin up a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster and grab the connection string
3. Create a Web Service on [Render](https://render.com/) (or Railway/Fly.io) pointed at this repo, with:
   - **Build command:** `npm run build`
   - **Start command:** `npm run start`
4. Add all the env vars from `backend/.env` to the platform's dashboard, with `NODE_ENV=production` and `CLIENT_URL` set to your deployed URL
5. Deploy — Express will serve the built React app and handle `/api` + Socket.io on the same origin

> **Note:** free tiers on platforms like Render spin the service down after inactivity, which will drop open Socket.io connections. Fine for a portfolio demo; consider a low-cost always-on instance if you want it to feel instant for reviewers.

## 📁 Project Structure

```
relay-chat/
├── backend/
│   └── src/
│       ├── controllers/     # auth, message, group business logic
│       ├── models/          # User, Message, Group, GroupMessage
│       ├── routes/          # /api/auth, /api/messages, /api/groups
│       ├── middleware/      # JWT auth, Arcjet rate limiting, socket auth
│       ├── lib/             # db, socket.io, cloudinary, env config
│       └── server.js
├── frontend/
│   └── src/
│       ├── components/      # ChatContainer, MessageInput, GroupsList, etc.
│       ├── pages/           # ChatPage, LoginPage, SignUpPage
│       ├── store/           # Zustand: useAuthStore, useChatStore
│       └── lib/             # axios instance, formatting helpers
└── package.json              # root build/start scripts for single-service deploy
```

## 🔌 API Reference

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/signup` | Create an account |
| POST | `/api/auth/login` | Log in |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/auth/check` | Get the current session's user |
| PUT | `/api/auth/update-profile` | Update profile picture |
| GET | `/api/messages/contacts` | List all other users |
| GET | `/api/messages/chats` | List users you've messaged |
| GET | `/api/messages/:id` | Get DM history with a user |
| POST | `/api/messages/send/:id` | Send a DM (text/image/audio/reply) |
| PATCH | `/api/messages/:id/react` | Toggle a reaction on a DM |
| POST | `/api/groups` | Create a group |
| GET | `/api/groups` | List your groups |
| GET | `/api/groups/:id/messages` | Get a group's message history |
| POST | `/api/groups/:id/send` | Send a group message |
| PATCH | `/api/groups/:id/messages/:messageId/react` | Toggle a reaction on a group message |
| POST | `/api/groups/:id/members` | Add a member (admin only) |
| DELETE | `/api/groups/:id/members/:memberId` | Remove a member (admin only) |

### Key Socket.io events

| Event | Direction | Payload |
|---|---|---|
| `newMessage` / `newGroupMessage` | server → client | new message object |
| `messageReactionUpdated` / `groupMessageReactionUpdated` | server → client | `{ messageId, reactions }` |
| `getOnlineUsers` | server → client | array of online user IDs |
| `userLastSeen` | server → client | `{ userId, lastSeen }` |
| `newGroup` / `groupUpdated` / `removedFromGroup` | server → client | group membership changes |

## 🗺️ Roadmap

- [ ] Automated tests (Jest/Vitest + Supertest)
- [ ] End-to-end encryption
- [ ] AI-powered "catch me up" group summaries
- [ ] Message search
- [ ] Full PWA push notifications (currently in-tab only)

## 📄 License

ISC
