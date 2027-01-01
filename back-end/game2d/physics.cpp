// PLATFORM 2D fizikasi (WebAssembly): harakat, gravitatsiya, to'qnashuv.
// O'yin mantig'i bu yerda emas, foydalanuvchi scriptida.
// O'zgartirgandan keyin: node back-end/game2d/build.js
#define EXPORT(name) extern "C" __attribute__((export_name(#name)))

namespace {

constexpr int MAX_BODIES = 4000;
constexpr int MAX_PAIRS = 8000;
constexpr int SUBSTEPS = 4;
constexpr float MAX_SPEED = 1500.0f; // har qadamda < 8px: devordan o'tib ketmaydi

enum Type { NONE = 0, SOLID = 1, DYNAMIC = 2 };

// JS bu massivni to'g'ridan-to'g'ri yozadi va o'qiydi: hammasi float
struct Body {
    float type, x, y, w, h, vx, vy, grounded;
};

Body bodies[MAX_BODIES];
int pairs[MAX_PAIRS * 2]; // bir-biriga tegib turgan obyektlar

float clamp(float value, float low, float high) {
    return value < low ? low : value > high ? high : value;
}

bool overlaps(const Body& a, const Body& b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

bool touches(const Body& a, const Body& b) {
    return a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y;
}

void moveX(Body& body, float amount, int count) {
    body.x += amount;
    for (int i = 0; i < count; ++i) {
        const Body& wall = bodies[i];
        if (wall.type != SOLID || !overlaps(body, wall)) continue;
        body.x = amount > 0 ? wall.x - body.w : wall.x + wall.w;
        body.vx = 0;
    }
}

void moveY(Body& body, float amount, int count) {
    body.y += amount;
    for (int i = 0; i < count; ++i) {
        const Body& wall = bodies[i];
        if (wall.type != SOLID || !overlaps(body, wall)) continue;
        if (amount > 0) {
            body.y = wall.y - body.h;
            body.grounded = 1;
        } else {
            body.y = wall.y + wall.h;
        }
        body.vy = 0;
    }
}

} // namespace

EXPORT(bodies) float* bodiesPointer() { return &bodies[0].type; }
EXPORT(pairs) int* pairsPointer() { return pairs; }
EXPORT(stride) int stride() { return sizeof(Body) / sizeof(float); }
EXPORT(capacity) int capacity() { return MAX_BODIES; }

// Bir kadr. Tegib turgan juftliklar sonini qaytaradi.
EXPORT(step) int step(int count, float dt, float gravity) {
    if (count > MAX_BODIES) count = MAX_BODIES;
    const float slice = dt / SUBSTEPS;

    for (int i = 0; i < count; ++i) bodies[i].grounded = 0;

    for (int sub = 0; sub < SUBSTEPS; ++sub) {
        for (int i = 0; i < count; ++i) {
            Body& body = bodies[i];
            if (body.type != DYNAMIC) continue;
            body.vx = clamp(body.vx, -MAX_SPEED, MAX_SPEED);
            body.vy = clamp(body.vy + gravity * slice, -MAX_SPEED, MAX_SPEED);
            moveX(body, body.vx * slice, count);
            moveY(body, body.vy * slice, count);
        }
    }

    int found = 0;
    for (int i = 0; i < count; ++i) {
        if (bodies[i].type != DYNAMIC) continue;
        for (int j = 0; j < count && found < MAX_PAIRS; ++j) {
            // Ikkalasi ham harakatlanuvchi bo'lsa juftlik bir marta yoziladi
            if (i == j || (bodies[j].type == DYNAMIC && j < i)) continue;
            if (!touches(bodies[i], bodies[j])) continue;
            pairs[found * 2] = i;
            pairs[found * 2 + 1] = j;
            ++found;
        }
    }
    return found;
}
