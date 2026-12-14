module.exports = {
  "channels": {},
  "fixtures": {},
  "fixtureGroups": {},
  "memories": {},
  "liveMemories": {
    "1": {
      "members": [
        "segments:all:bar"
      ],
      "states": [
        [
          {
            "channels": {
              "m": 255,
              "r": 255,
              "g": 0,
              "b": 0
            },
            "mirrored": false
          },
          {
            "channels": {
              "m": 255,
              "r": 255,
              "g": 255,
              "b": 0
            },
            "mirrored": false
          },
          {
            "channels": {
              "m": 255,
              "r": 0,
              "g": 255,
              "b": 0
            },
            "mirrored": false
          },
          {
            "channels": {
              "m": 255,
              "r": 0,
              "g": 0,
              "b": 255
            },
            "mirrored": false
          },
          {
            "channels": {
              "m": 255,
              "r": 255,
              "g": 0,
              "b": 1
            },
            "mirrored": false
          }
        ]
      ],
      "value": 187,
      "on": false,
      "name": "xxx",
      "order": "members",
      "gradientSpeed": 12.612169231785714,
      "override": true,
      "gradientMovementInverted": false,
      "gradientIgnoreFixtureOffset": false,
      "gradientMovement": false,
      "globalSpeed": false,
      "globalSpeedFactor": 1,
      "repeat": 1,
      "pattern": "alternate",
      "compact": false
    },
    "2": {
      "members": [
        "type:white3ch",
        "type:rgbwauv",
        "type:bar15",
        "type:flach",
        "type:blinder19",
        "type:hazer",
        "type:movingspot"
      ],
      "states": [
        {
          "on": true,
          "channels": {
            "m": 255,
            "r": 255,
            "g": 255,
            "b": 255,
            "w": 255
          }
        }
      ],
      "value": 255,
      "on": false,
      "name": "1",
      "order": "members",
      "compact": false
    }
  },
  "liveChases": {
    "1": {
      "on": false,
      "stopped": true,
      "value": 255,
      "members": [
        "segments:blinder_1",
        "segments:bar_1",
        "segments:bar_2",
        "segments:blinder_2"
      ],
      "light": {
        "from": 0.23958333333333337,
        "to": 0.734375
      },
      "speed": 0.767,
      "colors": [
        {
          "channels": {
            "m": 255,
            "r": 255,
            "g": {
              "from": 0,
              "to": 177
            }
          }
        },
        {
          "channels": {
            "m": 255,
            "r": 0,
            "g": 0,
            "b": 255
          }
        }
      ],
      "colorsDraft": null,
      "single": true,
      "burst": false,
      "fadeLockedToSpeed": true,
      "name": "xxx",
      "fade": 0,
      "colorMode": "random",
      "order": "members",
      "orderDirection": "forward",
      "orderAdvance": "member",
      "colorSelection": "random",
      "mixing": "override",
      "fadeRatio": 0,
      "globalSpeed": true,
      "globalSpeedFactor": 1,
      "orderEdges": "wrap",
      "mirror": false,
      "compact": false
    },
    "2": {
      "on": false,
      "stopped": true,
      "value": 255,
      "members": [
        "type:white3ch",
        "type:rgbwauv",
        "type:bar15",
        "type:flach",
        "type:blinder19",
        "type:hazer",
        "type:movingspot"
      ],
      "light": {
        "from": 0.1875,
        "to": 0.36979166666666663
      },
      "speed": 0.03999999999999915,
      "colors": [
        {
          "channels": {
            "m": 255,
            "r": 255,
            "g": 255,
            "b": 255,
            "w": 255
          }
        }
      ],
      "colorsDraft": null,
      "single": true,
      "burst": false,
      "fadeLockedToSpeed": true,
      "name": "w",
      "mixing": "swop",
      "fade": 0,
      "compact": true,
      "globalSpeed": false
    }
  },
  "liveMovements": {
    "1": {
      "on": false,
      "stopped": true,
      "members": [
        "type:movingspot"
      ],
      "order": "members",
      "pattern": "line",
      "center": {
        "pan": 127,
        "tilt": 127
      },
      "scaleX": 111,
      "scaleY": 0,
      "rotation": 90,
      "offset": 0.12,
      "speed": 2.904329877524681,
      "invert": "none",
      "rotationOffset": 0,
      "globalSpeed": false,
      "globalSpeedFactor": 8,
      "spreadX": 58,
      "name": "Movement 1",
      "compact": false
    }
  },
  "dmxMaster": 255,
  "dmxMasterFade": 0,
  "paused": false,
  "globalSpeed": 0.49811028917881783
};
