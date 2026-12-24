import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults, validateParameters } from './../../wayfinder'
/**
* @see \App\Modules\Jobs\Http\Controllers\JobController::index
* @see app/Modules/Jobs/Http/Controllers/JobController.php:50
* @route '/jobs'
*/
export const index = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

index.definition = {
    methods: ["get","head"],
    url: '/jobs',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Jobs\Http\Controllers\JobController::index
* @see app/Modules/Jobs/Http/Controllers/JobController.php:50
* @route '/jobs'
*/
index.url = (options?: RouteQueryOptions) => {
    return index.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Jobs\Http\Controllers\JobController::index
* @see app/Modules/Jobs/Http/Controllers/JobController.php:50
* @route '/jobs'
*/
index.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Jobs\Http\Controllers\JobController::index
* @see app/Modules/Jobs/Http/Controllers/JobController.php:50
* @route '/jobs'
*/
index.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: index.url(options),
    method: 'head',
})

/**
* @see \App\Modules\Jobs\Http\Controllers\JobController::index
* @see app/Modules/Jobs/Http/Controllers/JobController.php:50
* @route '/jobs'
*/
const indexForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Jobs\Http\Controllers\JobController::index
* @see app/Modules/Jobs/Http/Controllers/JobController.php:50
* @route '/jobs'
*/
indexForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Jobs\Http\Controllers\JobController::index
* @see app/Modules/Jobs/Http/Controllers/JobController.php:50
* @route '/jobs'
*/
indexForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

index.form = indexForm

/**
* @see \App\Modules\Jobs\Http\Controllers\JobController::show
* @see app/Modules/Jobs/Http/Controllers/JobController.php:86
* @route '/jobs/{job}/{slug?}'
*/
export const show = (args: { job: number | { id: number }, slug?: string | number } | [job: number | { id: number }, slug: string | number ], options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(args, options),
    method: 'get',
})

show.definition = {
    methods: ["get","head"],
    url: '/jobs/{job}/{slug?}',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Jobs\Http\Controllers\JobController::show
* @see app/Modules/Jobs/Http/Controllers/JobController.php:86
* @route '/jobs/{job}/{slug?}'
*/
show.url = (args: { job: number | { id: number }, slug?: string | number } | [job: number | { id: number }, slug: string | number ], options?: RouteQueryOptions) => {
    if (Array.isArray(args)) {
        args = {
            job: args[0],
            slug: args[1],
        }
    }

    args = applyUrlDefaults(args)

    validateParameters(args, [
        "slug",
    ])

    const parsedArgs = {
        job: typeof args.job === 'object'
        ? args.job.id
        : args.job,
        slug: args.slug,
    }

    return show.definition.url
            .replace('{job}', parsedArgs.job.toString())
            .replace('{slug?}', parsedArgs.slug?.toString() ?? '')
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Jobs\Http\Controllers\JobController::show
* @see app/Modules/Jobs/Http/Controllers/JobController.php:86
* @route '/jobs/{job}/{slug?}'
*/
show.get = (args: { job: number | { id: number }, slug?: string | number } | [job: number | { id: number }, slug: string | number ], options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Jobs\Http\Controllers\JobController::show
* @see app/Modules/Jobs/Http/Controllers/JobController.php:86
* @route '/jobs/{job}/{slug?}'
*/
show.head = (args: { job: number | { id: number }, slug?: string | number } | [job: number | { id: number }, slug: string | number ], options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: show.url(args, options),
    method: 'head',
})

/**
* @see \App\Modules\Jobs\Http\Controllers\JobController::show
* @see app/Modules/Jobs/Http/Controllers/JobController.php:86
* @route '/jobs/{job}/{slug?}'
*/
const showForm = (args: { job: number | { id: number }, slug?: string | number } | [job: number | { id: number }, slug: string | number ], options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Jobs\Http\Controllers\JobController::show
* @see app/Modules/Jobs/Http/Controllers/JobController.php:86
* @route '/jobs/{job}/{slug?}'
*/
showForm.get = (args: { job: number | { id: number }, slug?: string | number } | [job: number | { id: number }, slug: string | number ], options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Jobs\Http\Controllers\JobController::show
* @see app/Modules/Jobs/Http/Controllers/JobController.php:86
* @route '/jobs/{job}/{slug?}'
*/
showForm.head = (args: { job: number | { id: number }, slug?: string | number } | [job: number | { id: number }, slug: string | number ], options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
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
* @see \App\Modules\Applications\Http\Controllers\SavedJobController::save
* @see app/Modules/Applications/Http/Controllers/SavedJobController.php:16
* @route '/jobs/{job}/save'
*/
export const save = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: save.url(args, options),
    method: 'post',
})

save.definition = {
    methods: ["post"],
    url: '/jobs/{job}/save',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\SavedJobController::save
* @see app/Modules/Applications/Http/Controllers/SavedJobController.php:16
* @route '/jobs/{job}/save'
*/
save.url = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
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

    return save.definition.url
            .replace('{job}', parsedArgs.job.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\SavedJobController::save
* @see app/Modules/Applications/Http/Controllers/SavedJobController.php:16
* @route '/jobs/{job}/save'
*/
save.post = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: save.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SavedJobController::save
* @see app/Modules/Applications/Http/Controllers/SavedJobController.php:16
* @route '/jobs/{job}/save'
*/
const saveForm = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: save.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\SavedJobController::save
* @see app/Modules/Applications/Http/Controllers/SavedJobController.php:16
* @route '/jobs/{job}/save'
*/
saveForm.post = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: save.url(args, options),
    method: 'post',
})

save.form = saveForm

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::quickApply
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:38
* @route '/jobs/{job}/quick-apply'
*/
export const quickApply = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: quickApply.url(args, options),
    method: 'post',
})

quickApply.definition = {
    methods: ["post"],
    url: '/jobs/{job}/quick-apply',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::quickApply
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:38
* @route '/jobs/{job}/quick-apply'
*/
quickApply.url = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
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

    return quickApply.definition.url
            .replace('{job}', parsedArgs.job.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::quickApply
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:38
* @route '/jobs/{job}/quick-apply'
*/
quickApply.post = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: quickApply.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::quickApply
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:38
* @route '/jobs/{job}/quick-apply'
*/
const quickApplyForm = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: quickApply.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\QuickApplyController::quickApply
* @see app/Modules/Applications/Http/Controllers/QuickApplyController.php:38
* @route '/jobs/{job}/quick-apply'
*/
quickApplyForm.post = (args: { job: number | { id: number } } | [job: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: quickApply.url(args, options),
    method: 'post',
})

quickApply.form = quickApplyForm

const jobs = {
    index: Object.assign(index, index),
    show: Object.assign(show, show),
    save: Object.assign(save, save),
    quickApply: Object.assign(quickApply, quickApply),
}

export default jobs