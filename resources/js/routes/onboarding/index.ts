import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../wayfinder'
/**
* @see \App\Modules\Profiles\Http\Controllers\OnboardingController::show
* @see app/Modules/Profiles/Http/Controllers/OnboardingController.php:33
* @route '/onboarding'
*/
export const show = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(options),
    method: 'get',
})

show.definition = {
    methods: ["get","head"],
    url: '/onboarding',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\OnboardingController::show
* @see app/Modules/Profiles/Http/Controllers/OnboardingController.php:33
* @route '/onboarding'
*/
show.url = (options?: RouteQueryOptions) => {
    return show.definition.url + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\OnboardingController::show
* @see app/Modules/Profiles/Http/Controllers/OnboardingController.php:33
* @route '/onboarding'
*/
show.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\OnboardingController::show
* @see app/Modules/Profiles/Http/Controllers/OnboardingController.php:33
* @route '/onboarding'
*/
show.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: show.url(options),
    method: 'head',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\OnboardingController::show
* @see app/Modules/Profiles/Http/Controllers/OnboardingController.php:33
* @route '/onboarding'
*/
const showForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\OnboardingController::show
* @see app/Modules/Profiles/Http/Controllers/OnboardingController.php:33
* @route '/onboarding'
*/
showForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(options),
    method: 'get',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\OnboardingController::show
* @see app/Modules/Profiles/Http/Controllers/OnboardingController.php:33
* @route '/onboarding'
*/
showForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

show.form = showForm

/**
* @see \App\Modules\Profiles\Http\Controllers\OnboardingController::update
* @see app/Modules/Profiles/Http/Controllers/OnboardingController.php:82
* @route '/onboarding/{step}'
*/
export const update = (args: { step: string | number } | [step: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(args, options),
    method: 'put',
})

update.definition = {
    methods: ["put"],
    url: '/onboarding/{step}',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Modules\Profiles\Http\Controllers\OnboardingController::update
* @see app/Modules/Profiles/Http/Controllers/OnboardingController.php:82
* @route '/onboarding/{step}'
*/
update.url = (args: { step: string | number } | [step: string | number ] | string | number, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { step: args }
    }

    if (Array.isArray(args)) {
        args = {
            step: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        step: args.step,
    }

    return update.definition.url
            .replace('{step}', parsedArgs.step.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Profiles\Http\Controllers\OnboardingController::update
* @see app/Modules/Profiles/Http/Controllers/OnboardingController.php:82
* @route '/onboarding/{step}'
*/
update.put = (args: { step: string | number } | [step: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(args, options),
    method: 'put',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\OnboardingController::update
* @see app/Modules/Profiles/Http/Controllers/OnboardingController.php:82
* @route '/onboarding/{step}'
*/
const updateForm = (args: { step: string | number } | [step: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Profiles\Http\Controllers\OnboardingController::update
* @see app/Modules/Profiles/Http/Controllers/OnboardingController.php:82
* @route '/onboarding/{step}'
*/
updateForm.put = (args: { step: string | number } | [step: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

update.form = updateForm

const onboarding = {
    show: Object.assign(show, show),
    update: Object.assign(update, update),
}

export default onboarding