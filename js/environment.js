/* Studio-only civil time and seasonal inks. No assets; weather is opt-in. */
(function (root) {
    'use strict';
    const clamp = v => Math.max(0, Math.min(1, v));
    const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    class LocalClock extends root.Clock {
        static fromQuery(query, options = {}) {
            const value = query.get('time');
            if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value || '')) {
                return query.has('time') ? root.Clock.fromQuery(query, options) : new LocalClock(options);
            }
            const clock = new LocalClock({ ...options, paused: true });
            clock.seek((Number(value.slice(0, 2)) + Number(value.slice(3)) / 60) / 24 * clock.duration);
            return clock;
        }
        constructor({ now = () => new Date(), paused = false } = {}) {
            super({ endHour: 22, paused }); this.now = now; this.local = true; this.sync();
        }
        sync() {
            const d = this.now();
            this.hour = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
            this.time = this.hour / 24 * this.duration;
        }
        seek(t) { this.local = false; return super.seek(t); }
        tick(t) { if (this.local) { if (!this.paused) this.sync(); return this.time; } return super.tick(t); }
        lightAt(progress) {
            const hour = clamp(progress) * 24;
            // A continuous stylised summer orbit, including the unseen night arc.
            const elevation = 0.14 + 1.12 * Math.cos((hour - 12.5) * Math.PI / 12);
            return { hour, sun: root.Sky.sun(elevation, Math.PI * (1.15 - (hour - 6) / 12)),
                warmth: 1 - root.LivingSky.ease(elevation / 0.55) };
        }
    }
    class Season {
        constructor(date = new Date(), override) {
            // Japanese summer calendar, retained as a summer painting in other months.
            const day = date.getMonth() * 31 + date.getDate();
            const phase = override || (day < 6 * 31 + 15 ? 'rainy' : day < 7 * 31 + 20 ? 'high' : 'late');
            this.phase = ['rainy', 'high', 'late'].includes(phase) ? phase : 'high';
            this.name = { rainy: 'Rainy season', high: 'High summer', late: 'Late summer' }[this.phase];
            this.color = { rainy: [143, 157, 164], high: [57, 137, 204], late: [218, 204, 170] }[this.phase];
            this.amount = { rainy: 0.4, high: 0.04, late: 0.22 }[this.phase];
        }
        apply(color) { return mix(color, this.color, this.amount); }
    }
    /**
     * Weather to blend the season's sky toward: cloud cover and rain, each 0 to 1, given by
     * hand (?overcast=0.8&rain=0.3 on a study page). Nothing is fetched: the site uses only
     * its own work, so there's no outside weather service and no one's data to license.
     */
    class RealWeather {
        constructor(enabled = false) { this.enabled = enabled; this.status = enabled ? 'ready' : 'off'; this.observation = null; }
        /** An observation from numbers given by hand (rain may be left out); null if the cloud cover isn't given. */
        static parse({ overcast, rain }) {
            const num = v => (v === null || v === undefined || v === '' ? NaN : Number(v));
            const o = num(overcast), r = rain === null || rain === undefined || rain === '' ? 0 : num(rain);
            if (!Number.isFinite(o) || !Number.isFinite(r)) return null;
            return { overcast: clamp(o), rain: clamp(r) };
        }
        load(given) {
            if (!this.enabled) return false;
            this.observation = RealWeather.parse(given || {});
            this.status = this.observation ? 'live' : 'unavailable';
            return Boolean(this.observation);
        }
    }
    class SeasonalWeather extends root.LivingSky.Weather {
        constructor(season, real) { super(); this.season = season; this.real = real; this.blend = 0; }
        get active() { return Boolean(this.real.observation) && this.blend < 1; }
        step(dt, reduced) {
            if (!this.active) return;
            if (reduced) { this.blend = 1; return; }
            this.blend += (1 - this.blend) * (1 - Math.exp(-Math.max(0, Math.min(dt, 0.1)) / 3));
            if (1 - this.blend < 0.0001) this.blend = 1;
        }
        sample(hour, seconds, reduced) {
            const s = super.sample(hour, seconds, reduced);
            if (hour < 6) { s.night = 1 - root.LivingSky.ease((hour - 5) / 1); s.bursts = []; s.glow = 0; }
            const observation = this.real.observation;
            if (observation) {
                for (const key of ['overcast', 'rain']) s[key] += (observation[key] - s[key]) * this.blend;
                s.rainbow *= 1 - this.blend;
            }
            return s;
        }
        sky(colors, state) { return super.sky(colors.map(c => this.season.apply(c)), state); }
    }
    root.SummerWorld = { LocalClock, Season, RealWeather, SeasonalWeather };
})(typeof window !== 'undefined' ? window : globalThis);
