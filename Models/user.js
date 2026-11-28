const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Farm = require('../Models/farm');
const userSchema = new mongoose.Schema({
    name: {
        type: String,
        require: true
    },

    email: {
        type: String,
        require: true
    },

    verificationtoken: {
        type: String,
        require: true
    },

    verified: {
        type: Boolean,
        require: true
    },

    // phonenumber: {
    //     type: String,
    //     require: true
    // },

    gender: {
        type: String,
        require: true
    },

    // dob: {
    //     type: String,
    //     require: true
    // },

    password: {
        type: String,
        require: true
    },

    otp:{
        type: String
    },

    // Run tomato plant detection (YOLO) when taking photos in the app. Default on.
    plantDetection: {
        type: Boolean,
        default: true
    },

    farms: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: Farm
        }
    ]
});

userSchema.statics.IsNumberInUse = async function (phoneno) {
    try {
        const user = await this.findOne({ phonenumber: phoneno });
        if (user) return false;

        return true;
    } catch (error) {
        console.log('error in phonenumber method', error.message);
        return false;
    }

}

userSchema.statics.IsNameInUse = async function (name) {
    try {
        const user = await this.findOne({ name: name });
        if (user) return false;

        return true;
    } catch (error) {
        console.log('error in username method', error.message);
        return false;
    }
}

userSchema.statics.IsEmailInUse = async function (email) {
    try {
        const user = await this.findOne({ email: email });
        if (user) return false;

        return true;
    } catch (error) {
        console.log('error in email method', error.message);
        return false;
    }
}

userSchema.statics.getid = async function (phoneno) {
    try {
        const user = await this.findOne({ phonenumber: phoneno });
        if (user) return user;

        return null;
    } catch (error) {
        console.log('error in phonenumber method', error.message);
        return null;
    }
}

userSchema.statics.getdetails = async function (id) {
    try {
        const user = await this.findOne({ _id: id });
        if (user) return user;

        return null;
    } catch (error) {
        console.log('error in phonenumber method', error.message);
        return null;
    }
}
var User = mongoose.model('User', userSchema);
module.exports = User;