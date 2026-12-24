import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../wayfinder'
import events from './events'
import interviewPrep from './interview-prep'
import packages from './packages'
/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::index
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:30
* @route '/applications'
*/
export const index = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

index.definition = {
    methods: ["get","head"],
    url: '/applications',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::index
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:30
* @route '/applications'
*/
index.url = (options?: RouteQueryOptions) => {
    return index.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::index
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:30
* @route '/applications'
*/
index.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::index
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:30
* @route '/applications'
*/
index.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: index.url(options),
    method: 'head',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::index
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:30
* @route '/applications'
*/
const indexForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::index
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:30
* @route '/applications'
*/
indexForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::index
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:30
* @route '/applications'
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
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::update
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:79
* @route '/applications/{application}'
*/
export const update = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'patch'> => ({
    url: update.url(args, options),
    method: 'patch',
})

update.definition = {
    methods: ["patch"],
    url: '/applications/{application}',
} satisfies RouteDefinition<["patch"]>

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::update
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:79
* @route '/applications/{application}'
*/
update.url = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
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

    return update.definition.url
            .replace('{application}', parsedArgs.application.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::update
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:79
* @route '/applications/{application}'
*/
update.patch = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'patch'> => ({
    url: update.url(args, options),
    method: 'patch',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::update
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:79
* @route '/applications/{application}'
*/
const updateForm = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PATCH',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::update
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:79
* @route '/applications/{application}'
*/
updateForm.patch = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PATCH',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

update.form = updateForm

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::deadline
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:88
* @route '/applications/{application}/deadline'
*/
export const deadline = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'patch'> => ({
    url: deadline.url(args, options),
    method: 'patch',
})

deadline.definition = {
    methods: ["patch"],
    url: '/applications/{application}/deadline',
} satisfies RouteDefinition<["patch"]>

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::deadline
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:88
* @route '/applications/{application}/deadline'
*/
deadline.url = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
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

    return deadline.definition.url
            .replace('{application}', parsedArgs.application.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::deadline
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:88
* @route '/applications/{application}/deadline'
*/
deadline.patch = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'patch'> => ({
    url: deadline.url(args, options),
    method: 'patch',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::deadline
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:88
* @route '/applications/{application}/deadline'
*/
const deadlineForm = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: deadline.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PATCH',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::deadline
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:88
* @route '/applications/{application}/deadline'
*/
deadlineForm.patch = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: deadline.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PATCH',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

deadline.form = deadlineForm

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::destroy
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:97
* @route '/applications/{application}'
*/
export const destroy = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

destroy.definition = {
    methods: ["delete"],
    url: '/applications/{application}',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::destroy
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:97
* @route '/applications/{application}'
*/
destroy.url = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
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

    return destroy.definition.url
            .replace('{application}', parsedArgs.application.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::destroy
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:97
* @route '/applications/{application}'
*/
destroy.delete = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::destroy
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:97
* @route '/applications/{application}'
*/
const destroyForm = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\ApplicationController::destroy
* @see app/Modules/Applications/Http/Controllers/ApplicationController.php:97
* @route '/applications/{application}'
*/
destroyForm.delete = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroy.form = destroyForm

const applications = {
    index: Object.assign(index, index),
    update: Object.assign(update, update),
    deadline: Object.assign(deadline, deadline),
    destroy: Object.assign(destroy, destroy),
    events: Object.assign(events, events),
    interviewPrep: Object.assign(interviewPrep, interviewPrep),
    packages: Object.assign(packages, packages),
}

export default applications