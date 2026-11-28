const cors = require('cors');
const express = require('express');
require('dotenv').config();
const app = express();
require('./Models/db');
const UserRouter = require('./routes/user')
const AdminRouter = require('./routes/admin')


app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

var bodyParser = require('body-parser');
app.use(bodyParser.json({limit: "500mb"}));
app.use(bodyParser.urlencoded({limit: "500mb", extended: true, parameterLimit:500000}));

app.use(UserRouter);
app.use(AdminRouter);
app.get('/', (req, res) => {
    res.send('Hello world');
});
app.listen(8000, () => {
    console.log('Port is listening');
});

