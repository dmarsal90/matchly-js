import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../wayfinder'
/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::store
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:22
* @route '/profile/cv'
*/
export const store = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

store.definition = {
    methods: ["post"],
    url: '/profile/cv',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::store
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:22
* @route '/profile/cv'
*/
store.url = (options?: RouteQueryOptions) => {
    return store.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::store
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:22
* @route '/profile/cv'
*/
store.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::store
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:22
* @route '/profile/cv'
*/
const storeForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::store
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:22
* @route '/profile/cv'
*/
storeForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

store.form = storeForm

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::download
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:33
* @route '/profile/cv/{cv}'
*/
export const download = (args: { cv: number | { id: number } } | [cv: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: download.url(args, options),
    method: 'get',
})

download.definition = {
    methods: ["get","head"],
    url: '/profile/cv/{cv}',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::download
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:33
* @route '/profile/cv/{cv}'
*/
download.url = (args: { cv: number | { id: number } } | [cv: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { cv: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { cv: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            cv: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        cv: typeof args.cv === 'object'
        ? args.cv.id
        : args.cv,
    }

    return download.definition.url
            .replace('{cv}', parsedArgs.cv.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::download
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:33
* @route '/profile/cv/{cv}'
*/
download.get = (args: { cv: number | { id: number } } | [cv: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: download.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::download
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:33
* @route '/profile/cv/{cv}'
*/
download.head = (args: { cv: number | { id: number } } | [cv: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: download.url(args, options),
    method: 'head',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::download
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:33
* @route '/profile/cv/{cv}'
*/
const downloadForm = (args: { cv: number | { id: number } } | [cv: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: download.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::download
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:33
* @route '/profile/cv/{cv}'
*/
downloadForm.get = (args: { cv: number | { id: number } } | [cv: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: download.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::download
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:33
* @route '/profile/cv/{cv}'
*/
downloadForm.head = (args: { cv: number | { id: number } } | [cv: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: download.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

download.form = downloadForm

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::primary
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:48
* @route '/profile/cv/{cv}/primary'
*/
export const primary = (args: { cv: number | { id: number } } | [cv: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'patch'> => ({
    url: primary.url(args, options),
    method: 'patch',
})

primary.definition = {
    methods: ["patch"],
    url: '/profile/cv/{cv}/primary',
} satisfies RouteDefinition<["patch"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::primary
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:48
* @route '/profile/cv/{cv}/primary'
*/
primary.url = (args: { cv: number | { id: number } } | [cv: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { cv: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { cv: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            cv: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        cv: typeof args.cv === 'object'
        ? args.cv.id
        : args.cv,
    }

    return primary.definition.url
            .replace('{cv}', parsedArgs.cv.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::primary
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:48
* @route '/profile/cv/{cv}/primary'
*/
primary.patch = (args: { cv: number | { id: number } } | [cv: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'patch'> => ({
    url: primary.url(args, options),
    method: 'patch',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::primary
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:48
* @route '/profile/cv/{cv}/primary'
*/
const primaryForm = (args: { cv: number | { id: number } } | [cv: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: primary.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PATCH',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::primary
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:48
* @route '/profile/cv/{cv}/primary'
*/
primaryForm.patch = (args: { cv: number | { id: number } } | [cv: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: primary.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PATCH',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

primary.form = primaryForm

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::destroy
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:57
* @route '/profile/cv/{cv}'
*/
export const destroy = (args: { cv: number | { id: number } } | [cv: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

destroy.definition = {
    methods: ["delete"],
    url: '/profile/cv/{cv}',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::destroy
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:57
* @route '/profile/cv/{cv}'
*/
destroy.url = (args: { cv: number | { id: number } } | [cv: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { cv: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { cv: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            cv: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        cv: typeof args.cv === 'object'
        ? args.cv.id
        : args.cv,
    }

    return destroy.definition.url
            .replace('{cv}', parsedArgs.cv.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::destroy
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:57
* @route '/profile/cv/{cv}'
*/
destroy.delete = (args: { cv: number | { id: number } } | [cv: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::destroy
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:57
* @route '/profile/cv/{cv}'
*/
const destroyForm = (args: { cv: number | { id: number } } | [cv: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\CvDocumentController::destroy
* @see app/Modules/Profiles/Http/Controllers/CvDocumentController.php:57
* @route '/profile/cv/{cv}'
*/
destroyForm.delete = (args: { cv: number | { id: number } } | [cv: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroy.form = destroyForm

const cv = {
    store: Object.assign(store, store),
    download: Object.assign(download, download),
    primary: Object.assign(primary, primary),
    destroy: Object.assign(destroy, destroy),
}

export default cv