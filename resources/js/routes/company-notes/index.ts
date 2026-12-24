import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../wayfinder'
/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::store
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:24
* @route '/company-notes'
*/
export const store = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

store.definition = {
    methods: ["post"],
    url: '/company-notes',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::store
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:24
* @route '/company-notes'
*/
store.url = (options?: RouteQueryOptions) => {
    return store.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::store
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:24
* @route '/company-notes'
*/
store.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::store
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:24
* @route '/company-notes'
*/
const storeForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::store
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:24
* @route '/company-notes'
*/
storeForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

store.form = storeForm

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::discover
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:48
* @route '/company-notes/discover'
*/
export const discover = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: discover.url(options),
    method: 'post',
})

discover.definition = {
    methods: ["post"],
    url: '/company-notes/discover',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::discover
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:48
* @route '/company-notes/discover'
*/
discover.url = (options?: RouteQueryOptions) => {
    return discover.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::discover
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:48
* @route '/company-notes/discover'
*/
discover.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: discover.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::discover
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:48
* @route '/company-notes/discover'
*/
const discoverForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: discover.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::discover
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:48
* @route '/company-notes/discover'
*/
discoverForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: discover.url(options),
    method: 'post',
})

discover.form = discoverForm

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::approve
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:60
* @route '/company-notes/{note}/approve'
*/
export const approve = (args: { note: number | { id: number } } | [note: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: approve.url(args, options),
    method: 'post',
})

approve.definition = {
    methods: ["post"],
    url: '/company-notes/{note}/approve',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::approve
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:60
* @route '/company-notes/{note}/approve'
*/
approve.url = (args: { note: number | { id: number } } | [note: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { note: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { note: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            note: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        note: typeof args.note === 'object'
        ? args.note.id
        : args.note,
    }

    return approve.definition.url
            .replace('{note}', parsedArgs.note.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::approve
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:60
* @route '/company-notes/{note}/approve'
*/
approve.post = (args: { note: number | { id: number } } | [note: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: approve.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::approve
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:60
* @route '/company-notes/{note}/approve'
*/
const approveForm = (args: { note: number | { id: number } } | [note: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: approve.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::approve
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:60
* @route '/company-notes/{note}/approve'
*/
approveForm.post = (args: { note: number | { id: number } } | [note: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: approve.url(args, options),
    method: 'post',
})

approve.form = approveForm

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::destroy
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:69
* @route '/company-notes/{note}'
*/
export const destroy = (args: { note: number | { id: number } } | [note: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

destroy.definition = {
    methods: ["delete"],
    url: '/company-notes/{note}',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::destroy
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:69
* @route '/company-notes/{note}'
*/
destroy.url = (args: { note: number | { id: number } } | [note: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { note: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { note: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            note: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        note: typeof args.note === 'object'
        ? args.note.id
        : args.note,
    }

    return destroy.definition.url
            .replace('{note}', parsedArgs.note.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::destroy
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:69
* @route '/company-notes/{note}'
*/
destroy.delete = (args: { note: number | { id: number } } | [note: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::destroy
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:69
* @route '/company-notes/{note}'
*/
const destroyForm = (args: { note: number | { id: number } } | [note: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\CompanyNoteController::destroy
* @see app/Modules/Applications/Http/Controllers/CompanyNoteController.php:69
* @route '/company-notes/{note}'
*/
destroyForm.delete = (args: { note: number | { id: number } } | [note: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroy.form = destroyForm

const companyNotes = {
    store: Object.assign(store, store),
    discover: Object.assign(discover, discover),
    approve: Object.assign(approve, approve),
    destroy: Object.assign(destroy, destroy),
}

export default companyNotes