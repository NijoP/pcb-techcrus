#!/usr/bin/env python3
"""Analyze the live EasyEDA PCB dump -> placement-input bundle for the engineering swarm.
Input : /tmp/pcb_dump.json (from /tmp/pcb_dump.js via CDP)
Output: pcb_placement/placement_input.json  (+ 00_board_state_backup.json)
"""
import json, re, math, collections

MIL=0.0254  # mm per mil (EasyEDA Pro internal unit = mil)
d=json.load(open('/tmp/pcb_dump.json'))
C,P=d['C'],d['P']

def pref(pid):
    m=re.match(r'^(.*?)(e\d+)$', pid); return m.group(1) if m else pid
pads_by_comp=collections.defaultdict(list)
for p in P: pads_by_comp[pref(p['id'])].append(p)

def padbb(pd):
    shp=pd.get('pad'); w=h=0
    if isinstance(shp,list) and len(shp)>=3:
        try:w=float(shp[1]);h=float(shp[2])
        except:pass
    if isinstance(shp,list) and shp and shp[0]=='OVAL': pass
    r=(pd.get('rotation') or 0)%180
    if 45<abs(r)<135: w,h=h,w
    return pd['x']-w/2,pd['y']-h/2,pd['x']+w/2,pd['y']+h/2

# scale sanity
byd={c['des']:c for c in C}
r1p=pads_by_comp[byd['R1']['id']]
pitch=math.hypot(r1p[0]['x']-r1p[1]['x'], r1p[0]['y']-r1p[1]['y'])
print(f"[scale] R1 pad pitch = {pitch:.1f} units = {pitch*MIL:.3f} mm (0603 land ~1.5mm expected)")

# functional group classification
def group(des):
    d=des; n=re.sub(r'\d+$','',des)
    num=int(re.findall(r'\d+',des)[0]) if re.findall(r'\d+',des) else 0
    if des in ('U4',): return('MCU','esp32')
    if des in ('U8',): return('IMU','imu')
    if des in ('U5',): return('OPTFLOW','pmw3901')   # BOTTOM (client)
    if des in ('U12',): return('TOF','vl53l3cx')     # CENTER (client)
    if des in ('U7',): return('EXPANDER','pcf8574')
    if des in ('U6',): return('FUELGAUGE','max17048')
    if des in ('U10',): return('CHARGE','tp4056')
    if des in ('U11','Q5'): return('PROTECTION','dw01a_fs8205')
    if des in ('U13',): return('PWRCTRL','ltc2954')
    if des in ('Q6',): return('PWRCTRL','pfet')
    if des in ('LDO1',): return('LDO_3V3','me6211c33')
    if des in ('U9',): return('LDO_1V8','me6211c18')
    if des in ('USBC1',): return('USB','usbc')
    if des in ('D6',): return('USB','esd')
    if des in ('R26','R27'): return('USB','cc_res')
    if des in ('U2','U3'): return('LIGHTDOME','ws2812b')
    if des in ('R11',): return('LIGHTDOME','ws_series')
    if des in ('SW1',): return('BUTTON','tact')
    if des in ('BT1','BT2'): return('BATTERY','terminal')
    if des in ('R33',): return('GND_TIE','net_tie')
    if des in ('D7','D8','D9'): return('STATUS_LED','led')
    if des in ('R36','R37','R38'): return('STATUS_LED','led_res')
    if des in ('C1','C2','C36'): return('POWER_BULK','vsys_bulk')
    if n=='CN': return('MOTOR','terminal')
    if des in ('Q1','Q2','Q3','Q4'): return('MOTOR','nfet')
    if des in ('D1','D2','D3','D4'): return('MOTOR','flyback')
    if des in ('R1','R3','R5','R7'): return('MOTOR','gate_res')
    if des in ('R2','R4','R6','R8'): return('MOTOR','gate_pd')
    return('PASSIVE_UNASSIGNED','?')

comps=[]
for c in C:
    ps=pads_by_comp[c['id']]
    xs=[];ys=[]
    for pd in ps:
        a,b,cc,dd=padbb(pd); xs+=[a,cc]; ys+=[b,dd]
    w=(max(xs)-min(xs)) if xs else 0
    h=(max(ys)-min(ys)) if ys else 0
    nets=sorted(set(q['net'] for q in c['pads'] if q['net']))
    g,sg=group(c['des'])
    comps.append({
        'des':c['des'],'group':g,'sub':sg,'fp':c['fp'],
        'w_mm':round(w*MIL,2),'h_mm':round(h*MIL,2),'area_mm2':round(w*h*MIL*MIL,2),
        'npads':len(c['pads']),'nets':nets,
        'cur_x_mm':round(c['x']*MIL,2),'cur_y_mm':round(c['y']*MIL,2),'cur_rot':c['rot'],'cur_layer':c['layer'],
        'id':c['id']
    })

# net members + classification
net_members=collections.defaultdict(list)
for c in C:
    for q in c['pads']:
        if q['net']: net_members[q['net']].append(f"{c['des']}.{q['n']}")
POWER={'VSYS','BAT+','B-','VBUS','+3V3','+1V8','GND','GNDA'}
def net_class(nn):
    if nn=='GND' or nn=='GNDA': return'GROUND'
    if nn in ('VSYS','BAT+','B-'): return'POWER_HIGH'
    if nn=='VBUS': return'POWER_MED'
    if nn=='+3V3': return'POWER_MED'
    if nn=='+1V8': return'POWER_LOW'
    if re.match(r'(PWM|Q\d_G)',nn): return'MOTOR_GATE'
    if 'MOT' in nn or re.match(r'M\d',nn): return'MOTOR_OUT'
    if re.match(r'(SPI|I2C|IMU|OF_|TOF|WS_|USB|D[PM]|SDA|SCL|SCLK|MOSI|MISO)',nn): return'SIGNAL'
    return'SIGNAL'
nets={nn:{'members':sorted(v),'n':len(v),'class':net_class(nn)} for nn,v in sorted(net_members.items())}

group_area=collections.Counter()
group_count=collections.Counter()
for c in comps:
    group_area[c['group']]+=c['area_mm2']; group_count[c['group']]+=1

bundle={
  'board':{'w_mm':40,'h_mm':55,'layers':4,'copper_oz':1,'unit':'mil','mm_per_unit':MIL},
  'client_constraints':[
     'Optical-flow sensor (U5/PMW3901) on BOTTOM layer',
     'ToF (U12/VL53L3CXV0DH1) adjacent to optical-flow; ToF as close to board CENTER as practical',
     'Four M2 mounting holes, one near each corner, edge clearance + keep-out',
     'Top and bottom placement allowed (4-layer)',
     'Do NOT route in this stage (placement only)'],
  'totals':{'ncomp':len(comps),'total_courtyard_mm2':round(sum(c['area_mm2'] for c in comps),1),
            'board_area_mm2':40*55,'density_pct':round(sum(c['area_mm2'] for c in comps)/(40*55)*100,1)},
  'groups':{g:{'count':group_count[g],'area_mm2':round(group_area[g],1)} for g in sorted(group_count)},
  'components':comps,'nets':nets
}
json.dump(bundle,open('pcb_placement/placement_input.json','w'),indent=1)
json.dump({'note':'current live positions BEFORE placement (backup)','comps':C},open('pcb_placement/00_board_state_backup.json','w'),indent=1)

print(f"\n[bundle] {len(comps)} comps, total courtyard {bundle['totals']['total_courtyard_mm2']} mm2 "
      f"on {40*55} mm2 = {bundle['totals']['density_pct']}% density")
print("[groups] (count, area mm2):")
for g in sorted(group_count, key=lambda k:-group_area[k]):
    print(f"   {g:20s} n={group_count[g]:2d}  area={group_area[g]:6.1f} mm2")
print(f"[nets] {len(nets)} nets; high-current:", [n for n,v in nets.items() if v['class']=='POWER_HIGH'])
big=sorted(comps,key=lambda c:-c['area_mm2'])[:8]
print("[largest parts]:", [(c['des'],c['group'],c['w_mm'],'x',c['h_mm']) for c in big])
