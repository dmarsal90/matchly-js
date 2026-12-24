import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../wayfinder'
/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::edit
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:23
* @route '/settings/privacy'
*/
export const edit = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: edit.url(options),
    method: 'get',
})

edit.definition = {
    methods: ["get","head"],
    url: '/settings/privacy',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::edit
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:23
* @route '/settings/privacy'
*/
edit.url = (options?: RouteQueryOptions) => {
    return edit.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::edit
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:23
* @route '/settings/privacy'
*/
edit.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: edit.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::edit
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:23
* @route '/settings/privacy'
*/
edit.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: edit.url(options),
    method: 'head',
})

/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::edit
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:23
* @route '/settings/privacy'
*/
const editForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: edit.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::edit
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:23
* @route '/settings/privacy'
*/
editForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: edit.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::edit
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:23
* @route '/settings/privacy'
*/
editForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: edit.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

edit.form = editForm

/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::consent
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:37
* @route '/settings/privacy/consent'
*/
export const consent = (options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: consent.url(options),
    method: 'put',
})

consent.definition = {
    methods: ["put"],
    url: '/settings/privacy/consent',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::consent
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:37
* @route '/settings/privacy/consent'
*/
consent.url = (options?: RouteQueryOptions) => {
    return consent.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::consent
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:37
* @route '/settings/privacy/consent'
*/
consent.put = (options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: consent.url(options),
    method: 'put',
})

/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::consent
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:37
* @route '/settings/privacy/consent'
*/
const consentForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: consent.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::consent
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:37
* @route '/settings/privacy/consent'
*/
consentForm.put = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: consent.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

consent.form = consentForm

/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::exportMethod
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:48
* @route '/settings/privacy/export'
*/
export const exportMethod = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: exportMethod.url(options),
    method: 'get',
})

exportMethod.definition = {
    methods: ["get","head"],
    url: '/settings/privacy/export',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::exportMethod
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:48
* @route '/settings/privacy/export'
*/
exportMethod.url = (options?: RouteQueryOptions) => {
    return exportMethod.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::exportMethod
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:48
* @route '/settings/privacy/export'
*/
exportMethod.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: exportMethod.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::exportMethod
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:48
* @route '/settings/privacy/export'
*/
exportMethod.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: exportMethod.url(options),
    method: 'head',
})

/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::exportMethod
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:48
* @route '/settings/privacy/export'
*/
const exportMethodForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: exportMethod.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::exportMethod
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:48
* @route '/settings/privacy/export'
*/
exportMethodForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: exportMethod.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Identity\Http\Controllers\PrivacyController::exportMethod
* @see app/Modules/Identity/Http/Controllers/PrivacyController.php:48
* @route '/settings/privacy/export'
*/
exportMethodForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: exportMethod.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

exportMethod.form = exportMethodForm

const privacy = {
    edit: Object.assign(edit, edit),
    consent: Object.assign(consent, consent),
    export: Object.assign(exportMethod, exportMethod),
}

export default privacy