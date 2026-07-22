const mongoose = require('mongoose');

const picking = new mongoose.Schema({
    fruitweight: {
        type: String,
        require: true
    },

    nooffruitsplant: {
        type: String,
        require: true
    },

    fruitweightplant: {
        type: String,
        require: true
    },

});

var Picking = mongoose.model('Picking',picking);
module.exports = Picking;