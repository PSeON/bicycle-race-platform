# Bicycle Race Platform

Product & technical design, plus a working implementation

- **Time limit:** 2 days
- **Stack:** Python + TypeScript (React)
- **Run with:** `docker compose up`

---

## THE BRIEF

Design and build a system for **managing, viewing and tracking bicycle races**, both multi-stage tours like the Tour de France and one-day classics. You own the product. We deliberately give you no feature list: deciding who the users are, what they need, and what to build first is a core part of the task.

> **AI is expected.** Use AI coding assistants and tools as much as you like. We want to see how well you direct them: the quality of your decisions, how you check what the AI produces, and how coherent the final result is. Volume of code is not the goal.

## 1. PRODUCT DESIGN

- Identify the **users** (e.g. organisers, commissaires, team staff, fans, media) and their key needs.
- Define the **features** and scope your MVP. State what you left out and why.
- Model the **domain**: races, editions, stages, teams, riders, results, classifications, time gaps, abandons, penalties. You decide how deep to go.
- Describe the main **user flows**. Wireframes or sketches are welcome.

## 2. TECHNICAL DESIGN

- **Architecture**: components, data model, API design and how data moves through the system.
- Key **decisions and trade-offs**: database, framework, live vs. polled updates, auth, and so on.
- How it would **scale and evolve** (e.g. live tracking during a stage, many concurrent viewers). Design only, no need to build it.

## 3. IMPLEMENTATION

- **Backend in Python** (framework of your choice) and **frontend in TypeScript + React**.
- The whole system starts with a single `docker compose up` on a clean machine: no manual steps, no external accounts or paid API keys, no local installs beyond Docker.
- Include **realistic seed data** so the app is useful as soon as it opens (e.g. a tour with several stages, teams and riders). A way to **simulate a race in progress** is a strong plus.
- Add **automated tests** where they matter most (e.g. classification and time-gap calculations).
- Depth over breadth: a few features done well beat many half-finished ones.

## DELIVERABLES

- A Git repository (link or archive) with the full source code and commit history.
- A `README.md` with run instructions, demo credentials and a short tour of the app.
- A design document (`DESIGN.md` or PDF, 2–5 pages) covering parts 1 and 2.
- A short **AI usage note**: tools used, how you used them, where they helped or failed, and what you changed by hand.
- Optional: a 3–5 minute screen recording walking through the product.

## HOW WE EVALUATE

|                      |                                           |     |
| -------------------- | ----------------------------------------- | --: |
| **Product thinking** | Users, scope, priorities, UX quality      | 25% |
| **Technical design** | Architecture, data model, API, trade-offs | 25% |
| **Working software** | Runs first time, correct, complete flows  | 25% |
| **Code quality**     | Structure, readability, tests             | 15% |
| **Use of AI**        | Effective, critical, well explained       | 10% |
