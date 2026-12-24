import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../wayfinder'
/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::index
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:20
* @route '/notifications'
*/
export const index = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

index.definition = {
    methods: ["get","head"],
    url: '/notifications',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::index
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:20
* @route '/notifications'
*/
index.url = (options?: RouteQueryOptions) => {
    return index.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::index
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:20
* @route '/notifications'
*/
index.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::index
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:20
* @route '/notifications'
*/
index.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: index.url(options),
    method: 'head',
})

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::index
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:20
* @route '/notifications'
*/
const indexForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::index
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:20
* @route '/notifications'
*/
indexForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::index
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:20
* @route '/notifications'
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
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::latest
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:33
* @route '/notifications/latest'
*/
export const latest = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: latest.url(options),
    method: 'get',
})

latest.definition = {
    methods: ["get","head"],
    url: '/notifications/latest',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::latest
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:33
* @route '/notifications/latest'
*/
latest.url = (options?: RouteQueryOptions) => {
    return latest.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::latest
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:33
* @route '/notifications/latest'
*/
latest.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: latest.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::latest
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:33
* @route '/notifications/latest'
*/
latest.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: latest.url(options),
    method: 'head',
})

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::latest
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:33
* @route '/notifications/latest'
*/
const latestForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: latest.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::latest
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:33
* @route '/notifications/latest'
*/
latestForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: latest.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::latest
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:33
* @route '/notifications/latest'
*/
latestForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: latest.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

latest.form = latestForm

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::readAll
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:49
* @route '/notifications/read-all'
*/
export const readAll = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: readAll.url(options),
    method: 'post',
})

readAll.definition = {
    methods: ["post"],
    url: '/notifications/read-all',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::readAll
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:49
* @route '/notifications/read-all'
*/
readAll.url = (options?: RouteQueryOptions) => {
    return readAll.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::readAll
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:49
* @route '/notifications/read-all'
*/
readAll.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: readAll.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::readAll
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:49
* @route '/notifications/read-all'
*/
const readAllForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: readAll.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::readAll
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:49
* @route '/notifications/read-all'
*/
readAllForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: readAll.url(options),
    method: 'post',
})

readAll.form = readAllForm

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::read
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:41
* @route '/notifications/{notification}/read'
*/
export const read = (args: { notification: string | number } | [notification: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: read.url(args, options),
    method: 'post',
})

read.definition = {
    methods: ["post"],
    url: '/notifications/{notification}/read',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::read
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:41
* @route '/notifications/{notification}/read'
*/
read.url = (args: { notification: string | number } | [notification: string | number ] | string | number, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { notification: args }
    }

    if (Array.isArray(args)) {
        args = {
            notification: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        notification: args.notification,
    }

    return read.definition.url
            .replace('{notification}', parsedArgs.notification.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::read
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:41
* @route '/notifications/{notification}/read'
*/
read.post = (args: { notification: string | number } | [notification: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: read.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::read
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:41
* @route '/notifications/{notification}/read'
*/
const readForm = (args: { notification: string | number } | [notification: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: read.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Notifications\Http\Controllers\NotificationController::read
* @see app/Modules/Notifications/Http/Controllers/NotificationController.php:41
* @route '/notifications/{notification}/read'
*/
readForm.post = (args: { notification: string | number } | [notification: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: read.url(args, options),
    method: 'post',
})

read.form = readForm

const notifications = {
    index: Object.assign(index, index),
    latest: Object.assign(latest, latest),
    readAll: Object.assign(readAll, readAll),
    read: Object.assign(read, read),
}

export default notifications