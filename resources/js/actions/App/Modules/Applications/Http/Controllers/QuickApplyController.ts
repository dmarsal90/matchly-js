import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../../../../wayfinder'
/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::start
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:38
* @route '/jobs/{job}/quick-apply'
*/
export const start = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: start.url(args, options),
    method: 'post',
})

start.definition = {
    methods: ["post"],
    url: '/jobs/{job}/quick-apply',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::start
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:38
* @route '/jobs/{job}/quick-apply'
*/
start.url = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { job: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { job: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            job: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        job: typeof args.job === 'object'
        ? args.job.id
        : args.job,
    }

    return start.definition.url
            .replace('{job}', parsedArgs.job.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::start
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:38
* @route '/jobs/{job}/quick-apply'
*/
start.post = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: start.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::start
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:38
* @route '/jobs/{job}/quick-apply'
*/
const startForm = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: start.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::start
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:38
* @route '/jobs/{job}/quick-apply'
*/
startForm.post = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: start.url(args, options),
    method: 'post',
})

start.form = startForm

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::show
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:50
* @route '/applications/packages/{package}'
*/
export const show = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(args, options),
    method: 'get',
})

show.definition = {
    methods: ["get","head"],
    url: '/applications/packages/{package}',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::show
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:50
* @route '/applications/packages/{package}'
*/
show.url = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { package: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { package: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            package: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        package: typeof args.package === 'object'
        ? args.package.id
        : args.package,
    }

    return show.definition.url
            .replace('{package}', parsedArgs.package.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::show
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:50
* @route '/applications/packages/{package}'
*/
show.get = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::show
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:50
* @route '/applications/packages/{package}'
*/
show.head = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: show.url(args, options),
    method: 'head',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::show
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:50
* @route '/applications/packages/{package}'
*/
const showForm = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::show
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:50
* @route '/applications/packages/{package}'
*/
showForm.get = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::show
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:50
* @route '/applications/packages/{package}'
*/
showForm.head = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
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
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::update
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:98
* @route '/applications/packages/{package}'
*/
export const update = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(args, options),
    method: 'put',
})

update.definition = {
    methods: ["put"],
    url: '/applications/packages/{package}',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::update
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:98
* @route '/applications/packages/{package}'
*/
update.url = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { package: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { package: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            package: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        package: typeof args.package === 'object'
        ? args.package.id
        : args.package,
    }

    return update.definition.url
            .replace('{package}', parsedArgs.package.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::update
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:98
* @route '/applications/packages/{package}'
*/
update.put = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(args, options),
    method: 'put',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::update
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:98
* @route '/applications/packages/{package}'
*/
const updateForm = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::update
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:98
* @route '/applications/packages/{package}'
*/
updateForm.put = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

update.form = updateForm

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::approve
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:111
* @route '/applications/packages/{package}/approve'
*/
export const approve = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: approve.url(args, options),
    method: 'post',
})

approve.definition = {
    methods: ["post"],
    url: '/applications/packages/{package}/approve',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::approve
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:111
* @route '/applications/packages/{package}/approve'
*/
approve.url = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { package: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { package: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            package: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        package: typeof args.package === 'object'
        ? args.package.id
        : args.package,
    }

    return approve.definition.url
            .replace('{package}', parsedArgs.package.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::approve
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:111
* @route '/applications/packages/{package}/approve'
*/
approve.post = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: approve.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::approve
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:111
* @route '/applications/packages/{package}/approve'
*/
const approveForm = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: approve.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::approve
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:111
* @route '/applications/packages/{package}/approve'
*/
approveForm.post = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: approve.url(args, options),
    method: 'post',
})

approve.form = approveForm

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::applied
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:122
* @route '/applications/packages/{package}/applied'
*/
export const applied = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: applied.url(args, options),
    method: 'post',
})

applied.definition = {
    methods: ["post"],
    url: '/applications/packages/{package}/applied',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::applied
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:122
* @route '/applications/packages/{package}/applied'
*/
applied.url = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { package: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { package: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            package: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        package: typeof args.package === 'object'
        ? args.package.id
        : args.package,
    }

    return applied.definition.url
            .replace('{package}', parsedArgs.package.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::applied
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:122
* @route '/applications/packages/{package}/applied'
*/
applied.post = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: applied.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::applied
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:122
* @route '/applications/packages/{package}/applied'
*/
const appliedForm = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: applied.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::applied
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:122
* @route '/applications/packages/{package}/applied'
*/
appliedForm.post = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: applied.url(args, options),
    method: 'post',
})

applied.form = appliedForm

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::retry
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:133
* @route '/applications/packages/{package}/retry'
*/
export const retry = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: retry.url(args, options),
    method: 'post',
})

retry.definition = {
    methods: ["post"],
    url: '/applications/packages/{package}/retry',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::retry
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:133
* @route '/applications/packages/{package}/retry'
*/
retry.url = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { package: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { package: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            package: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        package: typeof args.package === 'object'
        ? args.package.id
        : args.package,
    }

    return retry.definition.url
            .replace('{package}', parsedArgs.package.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::retry
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:133
* @route '/applications/packages/{package}/retry'
*/
retry.post = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: retry.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::retry
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:133
* @route '/applications/packages/{package}/retry'
*/
const retryForm = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: retry.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::retry
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:133
* @route '/applications/packages/{package}/retry'
*/
retryForm.post = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: retry.url(args, options),
    method: 'post',
})

retry.form = retryForm

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::letter
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:144
* @route '/applications/packages/{package}/letter.txt'
*/
export const letter = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: letter.url(args, options),
    method: 'get',
})

letter.definition = {
    methods: ["get","head"],
    url: '/applications/packages/{package}/letter.txt',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::letter
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:144
* @route '/applications/packages/{package}/letter.txt'
*/
letter.url = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { package: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { package: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            package: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        package: typeof args.package === 'object'
        ? args.package.id
        : args.package,
    }

    return letter.definition.url
            .replace('{package}', parsedArgs.package.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::letter
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:144
* @route '/applications/packages/{package}/letter.txt'
*/
letter.get = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: letter.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::letter
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:144
* @route '/applications/packages/{package}/letter.txt'
*/
letter.head = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: letter.url(args, options),
    method: 'head',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::letter
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:144
* @route '/applications/packages/{package}/letter.txt'
*/
const letterForm = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: letter.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::letter
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:144
* @route '/applications/packages/{package}/letter.txt'
*/
letterForm.get = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: letter.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::letter
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:144
* @route '/applications/packages/{package}/letter.txt'
*/
letterForm.head = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: letter.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

letter.form = letterForm

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::resumePreview
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:170
* @route '/applications/packages/{package}/resume-preview.pdf'
*/
export const resumePreview = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: resumePreview.url(args, options),
    method: 'get',
})

resumePreview.definition = {
    methods: ["get","head"],
    url: '/applications/packages/{package}/resume-preview.pdf',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::resumePreview
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:170
* @route '/applications/packages/{package}/resume-preview.pdf'
*/
resumePreview.url = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { package: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { package: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            package: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        package: typeof args.package === 'object'
        ? args.package.id
        : args.package,
    }

    return resumePreview.definition.url
            .replace('{package}', parsedArgs.package.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::resumePreview
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:170
* @route '/applications/packages/{package}/resume-preview.pdf'
*/
resumePreview.get = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: resumePreview.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::resumePreview
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:170
* @route '/applications/packages/{package}/resume-preview.pdf'
*/
resumePreview.head = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: resumePreview.url(args, options),
    method: 'head',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::resumePreview
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:170
* @route '/applications/packages/{package}/resume-preview.pdf'
*/
const resumePreviewForm = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: resumePreview.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::resumePreview
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:170
* @route '/applications/packages/{package}/resume-preview.pdf'
*/
resumePreviewForm.get = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: resumePreview.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::resumePreview
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:170
* @route '/applications/packages/{package}/resume-preview.pdf'
*/
resumePreviewForm.head = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: resumePreview.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

resumePreview.form = resumePreviewForm

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::resume
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:156
* @route '/applications/packages/{package}/resume.pdf'
*/
export const resume = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: resume.url(args, options),
    method: 'get',
})

resume.definition = {
    methods: ["get","head"],
    url: '/applications/packages/{package}/resume.pdf',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::resume
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:156
* @route '/applications/packages/{package}/resume.pdf'
*/
resume.url = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { package: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { package: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            package: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        package: typeof args.package === 'object'
        ? args.package.id
        : args.package,
    }

    return resume.definition.url
            .replace('{package}', parsedArgs.package.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::resume
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:156
* @route '/applications/packages/{package}/resume.pdf'
*/
resume.get = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: resume.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::resume
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:156
* @route '/applications/packages/{package}/resume.pdf'
*/
resume.head = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: resume.url(args, options),
    method: 'head',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::resume
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:156
* @route '/applications/packages/{package}/resume.pdf'
*/
const resumeForm = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: resume.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::resume
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:156
* @route '/applications/packages/{package}/resume.pdf'
*/
resumeForm.get = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: resume.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::resume
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:156
* @route '/applications/packages/{package}/resume.pdf'
*/
resumeForm.head = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: resume.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

resume.form = resumeForm

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::destroy
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:182
* @route '/applications/packages/{package}'
*/
export const destroy = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

destroy.definition = {
    methods: ["delete"],
    url: '/applications/packages/{package}',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::destroy
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:182
* @route '/applications/packages/{package}'
*/
destroy.url = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { package: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { package: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            package: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        package: typeof args.package === 'object'
        ? args.package.id
        : args.package,
    }

    return destroy.definition.url
            .replace('{package}', parsedArgs.package.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::destroy
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:182
* @route '/applications/packages/{package}'
*/
destroy.delete = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::destroy
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:182
* @route '/applications/packages/{package}'
*/
const destroyForm = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::destroy
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:182
* @route '/applications/packages/{package}'
*/
destroyForm.delete = (args: { package: number | { id: number } } | [packageParam: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroy.form = destroyForm

const QuickApplyController = { start, show, update, approve, applied, retry, letter, resumePreview, resume, destroy }

export default QuickApplyController