import fileInclude from "gulp-file-include";

export const html = () => {
    return app.gulp.src(app.path.src.html)
        .pipe(fileInclude())
        .pipe(app.plugins.replace(/@\//g, './'))
        .pipe(app.gulp.dest(app.path.build.html))
        .on('end', () => app.plugins.browsersync.reload())
}

// Rebuild all pages (used when a shared partial in src/components changes).
export const htmlAll = () => {
    return app.gulp.src(app.path.src.html)
        .pipe(fileInclude())
        .pipe(app.plugins.replace(/@\//g, './'))
        .pipe(app.gulp.dest(app.path.build.html))
        .on('end', () => app.plugins.browsersync.reload())
}
