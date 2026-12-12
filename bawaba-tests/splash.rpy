# Added to Ren'Py's sample game for the Bawaba iPhone test: runs by itself at start, no tap needed.
label splashscreen:
    scene black
    show text "{size=64}{color=#ffd23f}BAWABA RENPY OK{/color}{/size}" at truecenter
    pause 4.0
    hide text
    return
