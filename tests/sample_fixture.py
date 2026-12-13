"""Owner's SX 27 underside photo and six reported pairs, released and pressed."""


def button_test(part_id):
    return {
        "part_id": part_id,
        "sample": "Desk clock button",
        "orientation": "Underside with SX above 27",
        "source": "Owner photo and multimeter test",
        "contacts": [
            {"leg": "1", "position": "Top left", "pin": "1"},
            {"leg": "2"}, {"leg": "3"},
            {"leg": "4", "position": "Bottom right", "pin": "2"},
        ],
        "readings": [
            {"first": a, "second": b, "state": state, "beep": beep}
            for a, b, released in [("1","2",True), ("1","3",False), ("1","4",False),
                                   ("2","3",False), ("2","4",False), ("3","4",True)]
            for state, beep in [("Released",released), ("Pressed",True)]
        ],
    }


def jumper_event(pid):
    return {
        "project_id": pid,
        "title": "Vertical stripes on the display",
        "source": "Owner report during the desk clock test",
        "observation": "The display showed stripes. The yellow light still flashed.",
        "change": "The owner replaced the purple jumper wire on the DC pin.",
        "reason": "The tip looked damaged. It was hard to insert.",
        "result": "The display showed solid red. The button also worked.",
        "suspected_cause": "The old wire may have made poor contact.",
    }
