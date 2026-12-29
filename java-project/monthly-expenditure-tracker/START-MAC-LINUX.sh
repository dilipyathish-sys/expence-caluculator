#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

echo "Starting Monthly Expenditure Tracker..."
if ! command -v java >/dev/null 2>&1; then
  echo "Java 17 or newer was not found. Please install JDK 17 from https://adoptium.net/"
  exit 1
fi
if ! command -v mvn >/dev/null 2>&1; then
  echo "Maven was not found. Open this folder in IntelliJ IDEA or Eclipse and click Run on MonthlyExpenditureTrackerApplication."
  exit 1
fi

(
  sleep 8
  if command -v open >/dev/null 2>&1; then
    open http://localhost:8080
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open http://localhost:8080
  fi
) &

exec mvn spring-boot:run
