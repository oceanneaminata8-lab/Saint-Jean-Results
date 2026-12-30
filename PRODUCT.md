# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

Ships to Android and iOS with one shared design (Expo / React Native). Distributed as an APK; Expo Go for local testing. iOS-specific design language is not a goal.

## Users
- **Students** of Saint Jean Ingénieur (SJI): create an account with matricule, name and a verified email; read published results, programme, rank and transcripts.
- **Teachers**: enter marks for their courses and batches.
- **Administrators / officers**: manage students by level and batch, rosters per course and teacher, publish results, and sign transcripts.

## Product Purpose
Official academic results platform for Saint Jean Ingénieur: marks entry, publication, ranking, programme PDF by year, and transcripts. Success: students trust the results shown, staff publish them without paper.

## Positioning
Made by SJI students, for SJI students, while carrying the school's official results, programme PDF and transcript layout.

## Operating Context
Phones on school or home networks. Real email verification (Gmail SMTP) for sign-up. Self-hosted Node/Express API with a local MongoDB replica set. Admin completes only the digital signature on transcripts.

## Capabilities and Constraints
- Student record holds no email until the student proves one with a code at registration (matricule + name matched).
- Batches list students per course and teacher; programme PDF is polished and year-accessible.
- Transcript layout and programme PDF reference documents are still to be supplied by the user.
- No test or fictional data in the shipped build (dev seed is for local testing only).

## Brand Commitments
Name: Saint Jean Results. Credit line on the first page: "BUILT FOR SAINT JEAN INGENIEUR STUDENTS BY SJI STUDENTS". School logo at `frontend/assets/saint-jean-logo.png`.

## Evidence on Hand
Real school logo; official curriculum synced from `backend/src/infrastructure/database/curriculum/`. No testimonials, usage numbers or external proof available; do not invent any.

## Product Principles
- Trust first: results are official, clear and never ambiguous.
- Real over demo: no fake data or test affordances in what ships.
- Each role sees only its own scope (level, batch, programme).
- Students built it; it should feel like theirs without losing authority.

## Accessibility & Inclusion
Phone-first, readable contrast and large touch targets; French and English content (Anglophone and Francophone programmes).
