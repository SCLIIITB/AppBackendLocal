const { Schema, model } = require("mongoose");
const OtpSchema = new Schema({
    number: {
        type: String,
        require: true
    },

    otp: {
        type: String,
        require: true
    },
    createdAt: { type: Date, default: Date.now, index: { expires: 300 } }
}, { timestamps: true })

var Otp = model('Otp', OtpSchema);
module.exports = Otp;