"""Prompts used with the Ollama vision model."""


def tomato_growth_stage_prompt_AG() -> str:
    """Prompt asking the model to classify a tomato plant's growth stage(s) from an image."""
    return (
        "You are an expert agronomist specializing in tomato cultivation. "
        "Look at the provided image of a tomato plant and identify its current growth stage.\n\n"
        "Choose one or, if the plant clearly shows visual cues for two adjacent stages at once, "
        "two of the following growth stages:\n"
        "1. Side shooting\n"
        "2. Flowering\n"
        "3. Fruit development\n"
        "4. Fruit ripening\n"
        "5. Senescence\n\n"
        "Base your judgment on visible cues such as the presence and size of side shoots/suckers, "
        "flowers, green (unripe) fruit, coloring (reddening/ripening) fruit, and majority of yellowing, "
        "wilting, or dying foliage. Only report two stages if you can point to distinct visual "
        "evidence for each; otherwise report just one.\n\n"
        "Respond with ONLY a single JSON object, no other text, matching this exact schema:\n"
        "{\n"
        '  "growth_stages": [\n'
        "    {\n"
        '      "growth_stage_number": <integer, 1-5>,\n'
        '      "growth_stage_name": <string, one of "Side shooting", "Flowering", '
        '"Fruit development", "Fruit ripening", "Senescence">\n'
        "    }\n"
        "    // one entry, or two entries if two stages are both visible\n"
        "  ],\n"
        '  "reasoning": <string, one or two sentences explaining the visual evidence you used '
        "for each reported stage>\n"
        "}"
    )


def tomato_growth_stage_schema() -> dict:
    """JSON schema for the tomato growth stage response, for use with Ollama's `format` param."""
    stage_names = [
        "Side shooting",
        "Flowering",
        "Fruit development",
        "Fruit ripening",
        "Senescence",
    ]
    stage_item = {
        "type": "object",
        "properties": {
            "growth_stage_number": {"type": "integer", "enum": [1, 2, 3, 4, 5]},
            "growth_stage_name": {"type": "string", "enum": stage_names},
        },
        "required": ["growth_stage_number", "growth_stage_name"],
    }
    return {
        "type": "object",
        "properties": {
            "growth_stages": {
                "type": "array",
                "items": stage_item,
                "minItems": 1,
                "maxItems": 2,
            },
            "reasoning": {"type": "string"},
        },
        "required": ["growth_stages", "reasoning"],
    }


def note_time_extraction_prompt() -> str:
    """Prompt asking the model to read the Note/Time overlay burned into the image by NoteCam."""
    return (
        "This image has a small text overlay burned into the bottom-left corner by a "
        "camera timestamp app. The overlay has two lines, each starting with a label:\n"
        '  "Time: <date and time>"\n'
        '  "Note: <a short code/label>"\n\n'
        "Read the overlay text exactly as it appears, preserving punctuation, dashes, "
        "and capitalization. Ignore all other text and objects in the image.\n\n"
        "Respond with ONLY a single JSON object, no other text, matching this exact schema:\n"
        "{\n"
        '  "Note": <string, the exact text after "Note:">,\n'
        '  "Time": <string, the exact text after "Time:">\n'
        "}\n\n"
        'If a label is not visible in the image, use an empty string "" for its value.'
    )


def note_time_extraction_schema() -> dict:
    """JSON schema for the Note/Time overlay extraction response, for use with Ollama's `format` param."""
    return {
        "type": "object",
        "properties": {
            "Note": {"type": "string"},
            "Time": {"type": "string"},
        },
        "required": ["Note", "Time"],
    }
def tomato_ripeness_count_prompt() -> str:
    """Prompt asking the model to count tomatoes in an image by ripeness stage."""
    return (
        "You are an expert agronomist specializing in tomato cultivation. "
        "Look at the provided image and count every individual tomato fruit visible, "
        "classifying each one into exactly one of the following ripeness stages:\n\n"
        "1. Raw: the fruit is entirely or predominantly green, with little to no red, "
        "orange, or yellow coloring.\n"
        "2. Semi-ripe: the fruit is transitioning color, showing yellow or orangish-red, "
        "or a mix of red and green — it has started to ripen but is not yet fully red.\n"
        "3. Ripe: the fruit is fully or almost fully red, showing no significant green "
        "or yellow remaining.\n\n"
        "Count all fruits from (all visible tomato plants) that are visible and identifiable as tomatoes even if they are occuluded or small;"
        #"Count only fruit that are clearly visible and identifiable as tomatoes; do not "
        #"count fruit that are too small, blurry, or occluded to classify confidently.\n\n"
        "Respond with ONLY a single JSON object, no other text, matching this exact schema:\n"
        "{\n"
        '  "raw_count": <integer, number of raw (green) tomatoes>,\n'
        '  "semi_ripe_count": <integer, number of semi-ripe (yellow/orangish-red) tomatoes>,\n'
        '  "ripe_count": <integer, number of ripe (fully red) tomatoes>,\n'
        '  "total_count": <integer, sum of the three counts above>,\n'
        '  "reasoning": <string, one or two sentences explaining how you distinguished the stages>\n'
        "}"
    )


def tomato_ripeness_count_schema() -> dict:
    """JSON schema for the tomato ripeness count response, for use with Ollama's `format` param."""
    return {
        "type": "object",
        "properties": {
            "raw_count": {"type": "integer", "minimum": 0},
            "semi_ripe_count": {"type": "integer", "minimum": 0},
            "ripe_count": {"type": "integer", "minimum": 0},
            "total_count": {"type": "integer", "minimum": 0},
            "reasoning": {"type": "string"},
        },
        "required": [
            "raw_count",
            "semi_ripe_count",
            "ripe_count",
            "total_count",
            "reasoning",
        ],
    }


