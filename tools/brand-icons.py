import cairocffi as cairo, math, sys
OUT=sys.argv[1]
def grad_bg(ctx,S):
    g=cairo.LinearGradient(0,0,S,S); g.add_color_stop_rgb(0,0x0B/255,0x1E/255,0x46/255); g.add_color_stop_rgb(0.6,0x16/255,0x3A/255,0x8C/255); g.add_color_stop_rgb(1,0x1D/255,0x5A/255,0xE0/255)
    ctx.set_source(g); ctx.paint()
    # Cyan-Licht oben rechts
    r=cairo.RadialGradient(S*0.85,S*0.1,0,S*0.85,S*0.1,S*0.7); r.add_color_stop_rgba(0,0x22/255,0xD3/255,0xEE/255,0.45); r.add_color_stop_rgba(1,0x22/255,0xD3/255,0xEE/255,0)
    ctx.set_source(r); ctx.paint()
def mark(ctx,cx,cy,R,glow=True):
    # Ring (Haltestelle / Kreislauf) + goldener Kern
    if glow:
        gl=cairo.RadialGradient(cx,cy,R*0.3,cx,cy,R*1.6); gl.add_color_stop_rgba(0,1,1,1,0.10); gl.add_color_stop_rgba(1,1,1,1,0)
        ctx.set_source(gl); ctx.arc(cx,cy,R*1.6,0,2*math.pi); ctx.fill()
    ctx.set_line_width(R*0.27)
    lg=cairo.LinearGradient(cx-R,cy-R,cx+R,cy+R); lg.add_color_stop_rgb(0,1,1,1); lg.add_color_stop_rgb(1,0xC9/255,0xF4/255,1)
    ctx.set_source(lg); ctx.arc(cx,cy,R,0,2*math.pi); ctx.stroke()
    # Fahrspur: Bogen-Lücke mit Cyan-Segment
    ctx.set_source_rgb(0x22/255,0xD3/255,0xEE/255); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
    ctx.arc(cx,cy,R,-math.pi*0.5,-math.pi*0.12); ctx.stroke()
    gg=cairo.RadialGradient(cx-R*0.1,cy-R*0.1,0,cx,cy,R*0.38); gg.add_color_stop_rgb(0,0xFF/255,0xD7/255,0x7A/255); gg.add_color_stop_rgb(1,0xE9/255,0xA2/255,0x1F/255)
    ctx.set_source(gg); ctx.arc(cx,cy,R*0.36,0,2*math.pi); ctx.fill()
def png(name,S,fn):
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,S,S); c=cairo.Context(s); fn(c,S); s.write_to_png(f"{OUT}/{name}")
# App-Icon (iOS: ohne Transparenz, volle Fläche)
png("icon.png",1024,lambda c,S:(grad_bg(c,S),mark(c,S/2,S/2,S*0.27)))
# Android adaptive: Vordergrund transparent, Motiv in der sicheren Zone (66 %)
png("adaptive-icon.png",1024,lambda c,S:mark(c,S/2,S/2,S*0.2,glow=False))
# Android monochrom (Android 13 Themed Icons)
def mono(c,S):
    c.set_source_rgb(1,1,1); c.set_line_width(S*0.054); c.arc(S/2,S/2,S*0.2,0,2*math.pi); c.stroke(); c.arc(S/2,S/2,S*0.072,0,2*math.pi); c.fill()
png("monochrome-icon.png",1024,mono)
# Splash-Motiv (transparent, wird auf Navy gelegt)
png("splash-icon.png",1024,lambda c,S:mark(c,S/2,S/2,S*0.3))
png("favicon.png",64,lambda c,S:(grad_bg(c,S),mark(c,S/2,S/2,S*0.28,glow=False)))
for n,S in [("apple-touch-icon.png",180),("icon-192.png",192),("icon-512.png",512)]:
    png(n,S,lambda c,S:(grad_bg(c,S),mark(c,S/2,S/2,S*0.27)))
