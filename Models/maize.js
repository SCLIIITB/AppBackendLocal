const mongoose = require('mongoose');

const maizeSchema = new mongoose.Schema({
    // The plot (Models/plot.js) this plant belongs to; empty for records made before plots existed
    plot: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Plot',
    },
    cropname: {
        type: String,
        require: true
    },

    varietyname: {
        type: String,
        require: true
    },

    irrigationstatus: {
        type: String,
        require: true
    },

    cropcondition: {
        type: String,
        require: true
    },

    sowndate: {
        type: String,
        require: true
    },



    additionalremarks: {
        type: String,
        require: false
    },

    kneeheight: {
        plantheight: {
            type: String,
            require: true
        },
    
        lai: {
            type: String,
            require: true
        },
    
        biomass: {
            type: String,
            require: true
        }
        ,
        image3Url: [
            {
                type: Buffer,
                require: true
            }
        ]
    },

    tassellingstage: {
        plantheight: {
            type: String,
            require: true
        },
    
        lai: {
            type: String,
            require: true
        },
    
        biomass: {
            type: String,
            require: true
        }
        ,
        image3Url: [
            {
                type: Buffer,
                require: true
            }
        ]
    },

    grainfilling: {
        plantheight: {
            type: String,
            require: true
        },
    
        lai: {
            type: String,
            require: true
        },
    
        biomass: {
            type: String,
            require: true
        }
        ,
        image3Url: [
            {
                type: Buffer,
                require: true
            }
        ]
    },

    harvest: {
        plantheight: {
            type: String,
            require: true
        },
    
        lai: {
            type: String,
            require: true
        },
    
        biomass: {
            type: String,
            require: true
        }
        ,
        image3Url: [
            {
                type: Buffer,
                require: true
            }
        ]
    },

    physiological: {
        plantheight: {
            type: String,
            require: true
        },
    
        lai: {
            type: String,
            require: true
        },
    
        biomass: {
            type: String,
            require: true
        }
        ,
        image3Url: [
            {
                type: Buffer,
                require: true
            }
        ]
    },

    numberofcobs: {
        type: String,
        require: true
    },

    coblength: {
        type: String,
        require: true
    },

    cobgirth: {
        type: String,
        require: true
    },

    diameter: {
        type: String,
        require: true
    },

    cobweight: {
        type: String,
        require: true
    },

    numberofseedrow: {
        type: String,
        require: true
    },

    numberofgrainsrow: {
        type: String,
        require: true
    },

    seedweight: {
        type: String,
        require: true
    },
    latitude: {
        type: String,
        require: false
    },
    longitude: {
        type: String,
        require: false
    },
    E: {
        type: String,
        require: true
    },
    T: {
        type: String,
        require: true
    },
    R: {
        type: String,
        require: true
    },
    P: {
        type: String,
        require: true
    },
    V1: {
        type: String
    },
    V2: {
        type: String
    },
    V3: {
        type: String
    },

    sampleid: {
        type: String
    }
});

var Maize = mongoose.model('Maize', maizeSchema);
module.exports = Maize;