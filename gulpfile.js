import gulp from "gulp";
import { path } from "./gulp/config/path.js";
import { plugins } from "./gulp/config/plugins.js";

global.app = {
    path,
    gulp,
    plugins
};

import { copy, copyImages, copyStatic } from "./gulp/tasks/copy.js";
import { reset } from "./gulp/tasks/reset.js";
import { html, htmlAll } from "./gulp/tasks/html.js";
import { server } from "./gulp/tasks/server.js";
import { scss, precacheScss } from "./gulp/tasks/scss.js";

const watchers = [];

const watchOpts = {
    events: ['add', 'change', 'unlink'],
    awaitWriteFinish: {
        stabilityThreshold: 200,
        pollInterval: 50,
    },
};

function watcher(done) {
    watchers.push(gulp.watch(path.watch.assets, watchOpts, copy));
    watchers.push(gulp.watch(path.watch.images, watchOpts, copyImages));
    watchers.push(gulp.watch(path.watch.static, watchOpts, copyStatic));
    watchers.push(gulp.watch(path.watch.html, watchOpts, html));
    // Shared partials: rebuild all pages when a component changes.
    watchers.push(gulp.watch(`${app.path.srcFolder}/components/**/*.html`, watchOpts, htmlAll));
    watchers.push(gulp.watch(path.watch.scss, watchOpts, scss));
    done();
}

function cleanup() {
    watchers.forEach(w => w.close && w.close());
    if (app.plugins.browsersync && app.plugins.browsersync.active) {
        app.plugins.browsersync.exit();
    }
    process.exit(0);
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);

const dev = gulp.series(reset, precacheScss, gulp.parallel(copy, copyImages, copyStatic, html, scss), gulp.parallel(watcher, server));

gulp.task('default', dev);