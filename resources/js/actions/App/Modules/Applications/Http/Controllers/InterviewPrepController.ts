import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../../../../wayfinder'
/**
* @see \App\Modules\Applications\Http\Controllers\InterviewPrepController::show
* @see app/Modules/Applications/Http/Controllers/InterviewPrepController.php:25
* @route '/applications/{application}/interview-prep'
*/
export const show = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(args, options),
    method: 'get',
})

show.definition = {
    methods: ["get","head"],
    url: '/applications/{application}/interview-prep',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewPrepController::show
* @see app/Modules/Applications/Http/Controllers/InterviewPrepController.php:25
* @route '/applications/{application}/interview-prep'
*/
show.url = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { application: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { application: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            application: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        application: typeof args.application === 'object'
        ? args.application.id
        : args.application,
    }

    return show.definition.url
            .replace('{application}', parsedArgs.application.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewPrepController::show
* @see app/Modules/Applications/Http/Controllers/InterviewPrepController.php:25
* @route '/applications/{application}/interview-prep'
*/
show.get = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewPrepController::show
* @see app/Modules/Applications/Http/Controllers/InterviewPrepController.php:25
* @route '/applications/{application}/interview-prep'
*/
show.head = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: show.url(args, options),
    method: 'head',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewPrepController::show
* @see app/Modules/Applications/Http/Controllers/InterviewPrepController.php:25
* @route '/applications/{application}/interview-prep'
*/
const showForm = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewPrepController::show
* @see app/Modules/Applications/Http/Controllers/InterviewPrepController.php:25
* @route '/applications/{application}/interview-prep'
*/
showForm.get = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewPrepController::show
* @see app/Modules/Applications/Http/Controllers/InterviewPrepController.php:25
* @route '/applications/{application}/interview-prep'
*/
showForm.head = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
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
* @see \App\Modules\Applications\Http\Controllers\InterviewPrepController::store
* @see app/Modules/Applications/Http/Controllers/InterviewPrepController.php:60
* @route '/applications/{application}/interview-prep'
*/
export const store = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(args, options),
    method: 'post',
})

store.definition = {
    methods: ["post"],
    url: '/applications/{application}/interview-prep',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewPrepController::store
* @see app/Modules/Applications/Http/Controllers/InterviewPrepController.php:60
* @route '/applications/{application}/interview-prep'
*/
store.url = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { application: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { application: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            application: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        application: typeof args.application === 'object'
        ? args.application.id
        : args.application,
    }

    return store.definition.url
            .replace('{application}', parsedArgs.application.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewPrepController::store
* @see app/Modules/Applications/Http/Controllers/InterviewPrepController.php:60
* @route '/applications/{application}/interview-prep'
*/
store.post = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewPrepController::store
* @see app/Modules/Applications/Http/Controllers/InterviewPrepController.php:60
* @route '/applications/{application}/interview-prep'
*/
const storeForm = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewPrepController::store
* @see app/Modules/Applications/Http/Controllers/InterviewPrepController.php:60
* @route '/applications/{application}/interview-prep'
*/
storeForm.post = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(args, options),
    method: 'post',
})

store.form = storeForm

const InterviewPrepController = { show, store }

export default InterviewPrepController