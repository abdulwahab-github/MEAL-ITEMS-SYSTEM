const express = require("express");
const cors = require("cors");
require("dotenv").config();
const geoip = require("geoip-lite");
const routers = require("./src/allRoutes");
const { connectWithRetry } = require("./src/config/dbConfig");
const nodemailer = require("nodemailer");
const http = require("http");
const morgan = require("morgan");
const initializeSocket = require("./src/socket");
const cronjobs = require("./src/utils/cronJobs");
const product = require("./src/models/product/product");

// const cronJobs = require("./src/utils/cronJobs");

const app = express();
const server = http.createServer(app);
const io = initializeSocket(server); // `io` should now be properly returned
app.use(morgan("dev")); // Logging middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  cors({
    origin: (origin, callback) => {
      callback(null, true);
    },
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    credentials: true,
  })
);
app.use((req, res, next) => {
  req.io = io;
  next();
});

app.use("/uploads/", express.static("uploads"));
app.use("/api", routers);

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  const currDate = new Date();
  currDate.setDate(currDate.getDate() - 2);
  console.log(currDate);

  function fibonacci(n) {
    let series = [0, 1];
    for (let i = 2; i < n; i++) {
      series.push(series[i - 1] + series[i - 2]);
    }
    return series;
  }
  
  console.log(fibonacci(6)); // [0,1,1,2,3,5]
  
  

  const restApiUrl = `http://localhost:${PORT}`;
  const restLiveApiUrl = `${process.env.BASE_URL}`;
  console.log(`REST API URL: ${restApiUrl}`);
  console.log(`REST API LIVE URL: ${restLiveApiUrl}`);
  console.log(`Server running on port ${PORT}`);
  connectWithRetry();
});
