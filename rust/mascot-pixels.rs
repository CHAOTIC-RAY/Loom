#![no_std]
// All calls are synchronous over a private, fixed-size sprite workspace.
use core::{panic::PanicInfo, ptr};
const SIDE: usize = 640;
const PIXELS: usize = SIDE * SIDE;
const BYTES: usize = PIXELS * 4;
static mut TEXTURE: [u8; BYTES] = [0; BYTES];
static mut AUX: [u8; BYTES] = [0; BYTES];
static mut QUEUE: [u32; PIXELS] = [0; PIXELS];

#[panic_handler]
fn panic(_: &PanicInfo) -> ! { core::arch::wasm32::unreachable() }

#[no_mangle]
pub extern "C" fn sprite_ptr() -> *mut u8 { ptr::addr_of_mut!(TEXTURE).cast() }
#[no_mangle]
pub extern "C" fn aux_ptr() -> *mut u8 { ptr::addr_of_mut!(AUX).cast() }

#[no_mangle]
pub extern "C" fn lift_accent(x: usize, y: usize) {
    if x >= SIDE || y >= SIDE { return; }
    // Enqueuing clears the alpha, so no separate visited allocation is needed.
    unsafe {
        let data = sprite_ptr();
        let aux = aux_ptr();
        let queue = ptr::addr_of_mut!(QUEUE).cast::<u32>();
        ptr::write_bytes(aux, 0, BYTES);
        let seed = y * SIDE + x;
        let mut tail = 1;
        *queue = seed as u32;
        ptr::copy_nonoverlapping(data.add(seed * 4), aux.add(seed * 4), 4);
        ptr::write_bytes(data.add(seed * 4), 0, 4);
        let mut index = 0;
        while index < tail {
            let px = *queue.add(index) as usize;
            index += 1;
            let col = px % SIDE;
            let neighbors = [
                if col > 0 { px - 1 } else { PIXELS },
                if col + 1 < SIDE { px + 1 } else { PIXELS },
                if px >= SIDE { px - SIDE } else { PIXELS },
                if px + SIDE < PIXELS { px + SIDE } else { PIXELS },
            ];
            for n in neighbors {
                if n == PIXELS || *data.add(n * 4 + 3) == 0 { continue; }
                ptr::copy_nonoverlapping(data.add(n * 4), aux.add(n * 4), 4);
                ptr::write_bytes(data.add(n * 4), 0, 4);
                *queue.add(tail) = n as u32;
                tail += 1;
            }
        }
    }
}

#[no_mangle]
pub extern "C" fn remember_sprite() {
    unsafe { ptr::copy_nonoverlapping(sprite_ptr(), aux_ptr(), BYTES); }
}

fn blend(a: f64, b: f64, t: f64) -> f64 { a + (b-a)*t }
fn pixel(v: f64) -> u8 {
    let n = v as u8;
    if n == 255 || v <= 0.0 { return n; }
    let r = v - f64::from(n);
    n + u8::from(r > 0.5 || (r == 0.5 && n % 2 == 1))
}

#[no_mangle]
pub extern "C" fn clear_mark(x0: usize, y0: usize, x1: usize, y1: usize) {
    if x0 < 8 || y0 < 7 || x0 >= x1 || y0 >= y1 || x1 >= SIDE-8 || y1 >= SIDE-7 { return; }
    let (l,t,r,b) = (x0-8,y0-7,x1+8,y1+7);
    let data = sprite_ptr();
    let src = aux_ptr();
    let at = |x: usize,y: usize,c: usize| (y*SIDE+x)*4+c;
    unsafe {
        for y in t+1..b {
            let v = (y-t) as f64 / (b-t) as f64;
            for x in l+1..r {
                let u = (x-l) as f64 / (r-l) as f64;
                let e = (x-l).min(r-x).min(y-t).min(b-y).min(5) as f64 / 5.0;
                let smooth = e*e*(3.0-2.0*e);
                let grain = ((x*17+y*29)%11) as f64 * 0.18 - 0.90;
                for c in 0..3 {
                    let i = at(x,y,c);
                    let across = blend(*src.add(at(l,y,c)) as f64,*src.add(at(r,y,c)) as f64,u);
                    let down = blend(*src.add(at(x,t,c)) as f64,*src.add(at(x,b,c)) as f64,v);
                    *data.add(i) = pixel(blend(*src.add(i) as f64, blend(across,down,0.46)+grain, smooth));
                }
            }
        }
    }
}
