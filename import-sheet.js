require("dotenv").config();
const { google } = require("googleapis");
const admin = require("firebase-admin");

// Service Account files (paths from .env)
const serviceAccount = require(process.env.FIREBASE_SERVICE_ACCOUNT_PATH);

// Initialize Firebase Admin
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore();

// Setup Google Sheets API
const auth = new google.auth.GoogleAuth({
  keyFile: process.env.GOOGLE_SHEETS_KEY_PATH,
  scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
});

const sheets = google.sheets({
  version: "v4",
  auth,
});

// Your Google Sheet ID and range
const spreadsheetId = process.env.SPREADSHEET_ID;
const range = process.env.SPREADSHEET_RANGE;

// Fetch the data from Google Sheets
async function fetchSheetData() {
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range,
  });

  const rows = res.data.values;

  if (rows.length) {
    console.log("Data fetched successfully!");

    // Extract headers from the first row
    let headers = rows[0];

    // Skip any empty headers and replace with a default name
    headers = headers.map(header => header.trim() === "" ? `emptyField_${Math.random().toString(36).substr(2, 9)}` : header);

    const monthNames = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
    // Loop through the data (only the first two rows)
    rows.slice(1).forEach((row, index) => {
      const data = {};

      // Map the Google Sheet columns to Firestore fields
      data["amount"] = row[10] ? parseInt(row[10], 10) : null; // Amount as integer
      data["category"] = row[1] || null; // Category
      data["createdAt"] = admin.firestore.Timestamp.now();
      data["department"] = row[2] || null; // Department
      data["donationDate"] = row[7] || null; // Donation Date
      // data["encodedByUid"] = row[9] || null; // Encoded By UID
      data["giverKey"] = `${row[5] || ""} ${row[6] || ""}`.trim().toLowerCase() || null; // Giver Name
      data["giverName"] = `${row[5] || ""} ${row[6] || ""}`.trim() || null; // Giver Name
      data["groupId"] = "GENERAL"; // Group ID
      data["groupName"] = row[3] || null; // Group Name (if same as Group ID)
      data["ministry"] = row[3] || null; // Ministry (if same as Group ID)
      const monthIdx = row[8] ? monthNames.indexOf(row[8].trim().toLowerCase()) : -1;
      const monthNumber = monthIdx !== -1 ? monthIdx + 1 : (row[8] ? parseInt(row[8], 10) : null);
      data["month"] = monthNumber; // Month as integer
      data["monthKey"] = row[9] && monthNumber ? `${row[9]}-${monthNumber}` : null; // Month Key (Month-Year)
      data["noOfGivers"] = row[4] ? parseInt(row[4], 10) : null; // No. of Givers as integer
      data["notes"] = row[12] || null; // Notes
      data["recordedBy"] = row[11] || null; // Recorded By
      data["year"] = row[9] ? parseInt(row[9], 10) : null; // Year as integer

      // Add the document to Firestore (use the index as doc ID)
      db.collection("donations").doc(`db_transfer_${index + 1}`).set(data)
        .then(() => {
          console.log(`Added row ${index + 1} to Firestore`);
        }).catch((error) => {
          console.error("Error adding document: ", error);
        });
    });
  } else {
    console.log("No data found.");
  }
}

fetchSheetData();
