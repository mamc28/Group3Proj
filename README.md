# Scramble

Scramble is a study app for creating and reviewing flashcard sets. It helps
students organize study materials, practice with spaced review, and track
their progress.

## Features

- Create, edit, search, and organize flashcard sets
- Study cards with self-assessed confidence ratings
- Review progress and activity on the Progress dashboard
- Keep track of upcoming exams
- Connect with friends and share sets

## Contributors

Jackson Roy, Travis Ellis, Max McEvoy, Eric Lin, and Amelia Kulihaapai.

## Technology stack

Node.js, Express, Handlebars, PostgreSQL, and Docker Compose. Tests use Mocha,
Chai, and jsdom.

## Getting started

### Prerequisites

- Docker Desktop with Docker Compose
- A local `.env` file in `ProjectSourceCode` defining `POSTGRES_DB`,
  `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `SESSION_SECRET`.

### Run the app

From the repository root, start the app and its database.

```sh
cd ProjectSourceCode
docker compose up
```

Open http://localhost:3000.

### Run the tests

From `ProjectSourceCode`, run the suite with a separate test database.

```sh
docker compose -p lab10-test -f docker-compose.test.yaml up --abort-on-container-exit --exit-code-from tests
```

## Deployment

The team’s deployed application URL has yet to be added to this README.

## AI assistance

Prompt: “Can you reorganize the structure of this project so that it matches the
requirements presented in these instructions?
https://cuboulder-csci3308.pages.dev/docs/project/”

Codex consolidated the npm configuration under `ProjectSourceCode`, moved the
static assets into `src/resources`, and updated the Compose, Express, and test
paths for the new layout.
