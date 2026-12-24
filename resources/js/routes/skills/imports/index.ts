import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../wayfinder'
/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::github
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:32
* @route '/profile/imports/github'
*/
export const github = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: github.url(options),
    method: 'post',
})

github.definition = {
    methods: ["post"],
    url: '/profile/imports/github',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::github
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:32
* @route '/profile/imports/github'
*/
github.url = (options?: RouteQueryOptions) => {
    return github.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::github
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:32
* @route '/profile/imports/github'
*/
github.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: github.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::github
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:32
* @route '/profile/imports/github'
*/
const githubForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: github.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::github
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:32
* @route '/profile/imports/github'
*/
githubForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: github.url(options),
    method: 'post',
})

github.form = githubForm

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::portfolio
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:41
* @route '/profile/imports/portfolio'
*/
export const portfolio = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: portfolio.url(options),
    method: 'post',
})

portfolio.definition = {
    methods: ["post"],
    url: '/profile/imports/portfolio',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::portfolio
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:41
* @route '/profile/imports/portfolio'
*/
portfolio.url = (options?: RouteQueryOptions) => {
    return portfolio.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::portfolio
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:41
* @route '/profile/imports/portfolio'
*/
portfolio.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: portfolio.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::portfolio
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:41
* @route '/profile/imports/portfolio'
*/
const portfolioForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: portfolio.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::portfolio
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:41
* @route '/profile/imports/portfolio'
*/
portfolioForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: portfolio.url(options),
    method: 'post',
})

portfolio.form = portfolioForm

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::linkedin
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:50
* @route '/profile/imports/linkedin'
*/
export const linkedin = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: linkedin.url(options),
    method: 'post',
})

linkedin.definition = {
    methods: ["post"],
    url: '/profile/imports/linkedin',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::linkedin
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:50
* @route '/profile/imports/linkedin'
*/
linkedin.url = (options?: RouteQueryOptions) => {
    return linkedin.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::linkedin
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:50
* @route '/profile/imports/linkedin'
*/
linkedin.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: linkedin.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::linkedin
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:50
* @route '/profile/imports/linkedin'
*/
const linkedinForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: linkedin.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::linkedin
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:50
* @route '/profile/imports/linkedin'
*/
linkedinForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: linkedin.url(options),
    method: 'post',
})

linkedin.form = linkedinForm

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::cv
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:61
* @route '/profile/imports/cv'
*/
export const cv = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: cv.url(options),
    method: 'post',
})

cv.definition = {
    methods: ["post"],
    url: '/profile/imports/cv',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::cv
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:61
* @route '/profile/imports/cv'
*/
cv.url = (options?: RouteQueryOptions) => {
    return cv.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::cv
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:61
* @route '/profile/imports/cv'
*/
cv.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: cv.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::cv
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:61
* @route '/profile/imports/cv'
*/
const cvForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: cv.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::cv
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:61
* @route '/profile/imports/cv'
*/
cvForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: cv.url(options),
    method: 'post',
})

cv.form = cvForm

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::show
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:78
* @route '/profile/imports/{import}'
*/
export const show = (args: { import: number | { id: number } } | [importParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(args, options),
    method: 'get',
})

show.definition = {
    methods: ["get","head"],
    url: '/profile/imports/{import}',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::show
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:78
* @route '/profile/imports/{import}'
*/
show.url = (args: { import: number | { id: number } } | [importParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { import: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { import: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            import: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        import: typeof args.import === 'object'
        ? args.import.id
        : args.import,
    }

    return show.definition.url
            .replace('{import}', parsedArgs.import.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::show
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:78
* @route '/profile/imports/{import}'
*/
show.get = (args: { import: number | { id: number } } | [importParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::show
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:78
* @route '/profile/imports/{import}'
*/
show.head = (args: { import: number | { id: number } } | [importParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: show.url(args, options),
    method: 'head',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::show
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:78
* @route '/profile/imports/{import}'
*/
const showForm = (args: { import: number | { id: number } } | [importParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::show
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:78
* @route '/profile/imports/{import}'
*/
showForm.get = (args: { import: number | { id: number } } | [importParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::show
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:78
* @route '/profile/imports/{import}'
*/
showForm.head = (args: { import: number | { id: number } } | [importParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

show.form = showForm

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::confirm
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:99
* @route '/profile/imports/{import}/confirm'
*/
export const confirm = (args: { import: number | { id: number } } | [importParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: confirm.url(args, options),
    method: 'post',
})

confirm.definition = {
    methods: ["post"],
    url: '/profile/imports/{import}/confirm',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::confirm
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:99
* @route '/profile/imports/{import}/confirm'
*/
confirm.url = (args: { import: number | { id: number } } | [importParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { import: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { import: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            import: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        import: typeof args.import === 'object'
        ? args.import.id
        : args.import,
    }

    return confirm.definition.url
            .replace('{import}', parsedArgs.import.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::confirm
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:99
* @route '/profile/imports/{import}/confirm'
*/
confirm.post = (args: { import: number | { id: number } } | [importParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: confirm.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::confirm
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:99
* @route '/profile/imports/{import}/confirm'
*/
const confirmForm = (args: { import: number | { id: number } } | [importParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: confirm.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::confirm
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:99
* @route '/profile/imports/{import}/confirm'
*/
confirmForm.post = (args: { import: number | { id: number } } | [importParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: confirm.url(args, options),
    method: 'post',
})

confirm.form = confirmForm

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::destroy
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:110
* @route '/profile/imports/{import}'
*/
export const destroy = (args: { import: number | { id: number } } | [importParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

destroy.definition = {
    methods: ["delete"],
    url: '/profile/imports/{import}',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::destroy
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:110
* @route '/profile/imports/{import}'
*/
destroy.url = (args: { import: number | { id: number } } | [importParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { import: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { import: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            import: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        import: typeof args.import === 'object'
        ? args.import.id
        : args.import,
    }

    return destroy.definition.url
            .replace('{import}', parsedArgs.import.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::destroy
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:110
* @route '/profile/imports/{import}'
*/
destroy.delete = (args: { import: number | { id: number } } | [importParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::destroy
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:110
* @route '/profile/imports/{import}'
*/
const destroyForm = (args: { import: number | { id: number } } | [importParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\ProfileImportController::destroy
* @see app/Modules/Profiles/Http/Controllers/ProfileImportController.php:110
* @route '/profile/imports/{import}'
*/
destroyForm.delete = (args: { import: number | { id: number } } | [importParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroy.form = destroyForm

const imports = {
    github: Object.assign(github, github),
    portfolio: Object.assign(portfolio, portfolio),
    linkedin: Object.assign(linkedin, linkedin),
    cv: Object.assign(cv, cv),
    show: Object.assign(show, show),
    confirm: Object.assign(confirm, confirm),
    destroy: Object.assign(destroy, destroy),
}

export default imports