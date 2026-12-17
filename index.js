import express from "express";

import cors from "cors";

import helmet from "helmet";

import morgan from "morgan";

import dotenv from "dotenv";

dotenv.config();

const app = express();

const PORT = process.env.PORT || 5000;


// SECURITY

app.use(helmet());

app.use(cors({

    origin: process.env.CLIENT_URL ||
        "http://localhost:5173"

}));


// MIDDLEWARE

app.use(express.json());

app.use(express.urlencoded({

    extended: true

}));

app.use(morgan("dev"));


// HOME ROUTE

app.get("/", (req, res) => {

    res.json({

        message: "Welcome to E-Commerce Pro API",

        status: "Running",

        version: "1.0.0"

    });

});


// HEALTH CHECK

app.get("/api/health", (req, res) => {

    res.status(200).json({

        success: true,

        message: "Server is working correctly",

        timestamp: new Date()

    });

});


// ERROR HANDLER

app.use((err, req, res, next) => {

    console.error(err);

    res.status(500).json({

        success: false,

        message: "Internal Server Error"

    });

});


// START SERVER

app.listen(PORT, () => {

    console.log(
        `Server running on port ${PORT}`
    );

});
