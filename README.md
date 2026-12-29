# Monthly Expenditure Tracker

A full-stack personal finance tracker with dashboard KPIs, expenses, income, budgets, Chart.js analytics, CSV exports, and a downloadable **Java 17 + Spring Boot + H2** Maven project.

## Live Web Link

> **Note:** GitHub Pages only serves static files and cannot run the Express (`server.ts`) or Java Spring Boot backend APIs required by this app. To host a live web link, publish the app (or deploy it to a Node.js / Java host) and paste the resulting URL into the **About → Website** field on your GitHub repository page.

## Run the Web App Locally (Node.js + Express)

Prerequisites: Node.js 18+

```bash
npm install
npm run build
npm start
```

Open **http://localhost:3000** in your browser.

For development:

```bash
npm run dev
```

## Run the Java 17 + Spring Boot + H2 Backend

The complete Maven project is located in `java-project/monthly-expenditure-tracker/`.

- **Windows:** Open `java-project/monthly-expenditure-tracker` and run `START-WINDOWS.bat`.
- **Mac / Linux:** Run `./java-project/monthly-expenditure-tracker/START-MAC-LINUX.sh`.
- **Maven CLI:**
  ```bash
  cd java-project/monthly-expenditure-tracker
  mvn spring-boot:run
  ```

Open **http://localhost:8080** in your browser. See `java-project/monthly-expenditure-tracker/README.md` for full documentation, H2 console details, and REST API endpoints.

## Project Structure

- `public/` — HTML5, CSS3, Vanilla JS, and bundled Chart.js frontend served by Express
- `server.ts` / `server.js` — Express REST API server and static file host
- `lib/store.ts` — Persistent JSON file store (`data/tracker-db.json`)
- `downloads/monthly-expenditure-tracker.zip` — Downloadable Java Spring Boot project archive
- `java-project/monthly-expenditure-tracker/` — Complete Java 17 + Spring Boot + H2 Maven project and docs
