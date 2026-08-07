import * as dartSass from "sass";
import gulpSass from "gulp-sass";
import autoprefixer from "gulp-autoprefixer";
import groupCssMediaQueries from "gulp-group-css-media-queries";
import rename from "gulp-rename";
import cleanCss from 'gulp-clean-css';
import sourcemaps from 'gulp-sourcemaps';
import fs from "fs";
import path from "path";
import { pathToFileURL, fileURLToPath } from "url";
import { globSync } from "glob";

const sass = gulpSass(dartSass);

const scssRoot = path.resolve('src/scss');

// Cache of resolved partial contents keyed by canonical URL.
// dart-sass calls the importer for every @use/@import; serving from here
// skips repeated disk reads on every rebuild.
const partialCache = new Map();

function loadPartial(file) {
    const key = path.resolve(file);
    // Always re-read from disk so edits/new files are picked up without restart.
    const contents = fs.readFileSync(key, 'utf8');
    partialCache.set(key, contents);
    return contents;
}

// Modern dart-sass importer: resolve @use 'foo' / @import 'foo' against the
// scss root, trying _foo.scss then foo.scss, and serve from the in-memory cache.
const importer = {
    canonicalize(url) {
        const candidates = [
            path.resolve(scssRoot, `_${url}.scss`),
            path.resolve(scssRoot, `${url}.scss`),
        ];
        for (const candidate of candidates) {
            if (fs.existsSync(candidate)) {
                return pathToFileURL(candidate);
            }
        }
        return null;
    },
    load(canonicalUrl) {
        const file = fileURLToPath(canonicalUrl);
        return {
            contents: loadPartial(file),
            syntax: 'scss',
        };
    },
};

// Pre-warm the partial cache by reading every .scss file under src/scss.
// Runs once on startup so the first build hits memory; subsequent edits
// are re-read from disk by loadPartial on demand.
export const precacheScss = (done) => {
    const files = globSync(path.join(scssRoot, '**/*.scss'));
    files.forEach(loadPartial);
    done();
};

export const scss = () => {
    return app.gulp.src(app.path.src.scss)
        .pipe(sourcemaps.init())
        .pipe(sass({
            outputStyle: 'compressed',
            importer,
        }))
        .pipe(app.plugins.replace(/@\//g, '../'))
        .pipe(groupCssMediaQueries())
        .pipe(autoprefixer({
            grid: true,
            overrideBrowserslist: [
                "last 3 iOS versions",
                "last 3 Safari versions",
                "last 3 Chrome versions",
                "last 3 Firefox versions"
            ],
            cascade: true

        }))
        .pipe(cleanCss())
        .pipe(sourcemaps.write('./'))
        .pipe(rename({
            extname: ".min.css"
        }))
        .pipe(app.gulp.dest(app.path.build.css))
        .pipe(app.plugins.browsersync.stream())

}
