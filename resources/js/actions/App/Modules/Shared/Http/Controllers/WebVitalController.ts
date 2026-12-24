import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../../../../../wayfinder'
/**
* @see \App\Modules\Shared\Http\Controllers\WebVitalController::__invoke
* @see app/Modules/Shared/Http/Controllers/WebVitalController.php:20
* @route '/vitals'
*/
const WebVitalController = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: WebVitalController.url(options),
    method: 'post',
})

WebVitalController.definition = {
    methods: ["post"],
    url: '/vitals',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Shared\Http\Controllers\WebVitalController::__invoke
* @see app/Modules/Shared/Http/Controllers/WebVitalController.php:20
* @route '/vitals'
*/
WebVitalController.url = (options?: RouteQueryOptions) => {
    return WebVitalController.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Shared\Http\Controllers\WebVitalController::__invoke
* @see app/Modules/Shared/Http/Controllers/WebVitalController.php:20
* @route '/vitals'
*/
WebVitalController.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: WebVitalController.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Shared\Http\Controllers\WebVitalController::__invoke
* @see app/Modules/Shared/Http/Controllers/WebVitalController.php:20
* @route '/vitals'
*/
const WebVitalControllerForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: WebVitalController.url(options),
    method: 'post',
})

/**
* @see \App\Modules\Shared\Http\Controllers\WebVitalController::__invoke
* @see app/Modules/Shared/Http/Controllers/WebVitalController.php:20
* @route '/vitals'
*/
WebVitalControllerForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: WebVitalController.url(options),
    method: 'post',
})

WebVitalController.form = WebVitalControllerForm

export default WebVitalController