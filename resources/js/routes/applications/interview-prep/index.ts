import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../wayfinder'
import mockA0ae3f from './mock'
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
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::mock
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:44
* @route '/applications/{application}/interview-prep/mock'
*/
export const mock = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: mock.url(args, options),
    method: 'get',
})

mock.definition = {
    methods: ["get","head"],
    url: '/applications/{application}/interview-prep/mock',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::mock
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:44
* @route '/applications/{application}/interview-prep/mock'
*/
mock.url = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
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

    return mock.definition.url
            .replace('{application}', parsedArgs.application.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::mock
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:44
* @route '/applications/{application}/interview-prep/mock'
*/
mock.get = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: mock.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::mock
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:44
* @route '/applications/{application}/interview-prep/mock'
*/
mock.head = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: mock.url(args, options),
    method: 'head',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::mock
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:44
* @route '/applications/{application}/interview-prep/mock'
*/
const mockForm = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: mock.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::mock
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:44
* @route '/applications/{application}/interview-prep/mock'
*/
mockForm.get = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: mock.url(args, options),
    method: 'get',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::mock
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:44
* @route '/applications/{application}/interview-prep/mock'
*/
mockForm.head = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: mock.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

mock.form = mockForm

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::answer
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:32
* @route '/applications/{application}/interview-prep/answer'
*/
export const answer = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: answer.url(args, options),
    method: 'put',
})

answer.definition = {
    methods: ["put"],
    url: '/applications/{application}/interview-prep/answer',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::answer
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:32
* @route '/applications/{application}/interview-prep/answer'
*/
answer.url = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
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

    return answer.definition.url
            .replace('{application}', parsedArgs.application.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::answer
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:32
* @route '/applications/{application}/interview-prep/answer'
*/
answer.put = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: answer.url(args, options),
    method: 'put',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::answer
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:32
* @route '/applications/{application}/interview-prep/answer'
*/
const answerForm = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: answer.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::answer
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:32
* @route '/applications/{application}/interview-prep/answer'
*/
answerForm.put = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: answer.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

answer.form = answerForm

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::feedback
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:90
* @route '/applications/{application}/interview-prep/feedback'
*/
export const feedback = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: feedback.url(args, options),
    method: 'post',
})

feedback.definition = {
    methods: ["post"],
    url: '/applications/{application}/interview-prep/feedback',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::feedback
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:90
* @route '/applications/{application}/interview-prep/feedback'
*/
feedback.url = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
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

    return feedback.definition.url
            .replace('{application}', parsedArgs.application.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::feedback
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:90
* @route '/applications/{application}/interview-prep/feedback'
*/
feedback.post = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: feedback.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::feedback
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:90
* @route '/applications/{application}/interview-prep/feedback'
*/
const feedbackForm = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: feedback.url(args, options),
    method: 'post',
})

/**
* @see \App\Modules\Applications\Http\Controllers\InterviewAnswerController::feedback
* @see app/Modules/Applications/Http/Controllers/InterviewAnswerController.php:90
* @route '/applications/{application}/interview-prep/feedback'
*/
feedbackForm.post = (args: { application: number | { id: number } } | [application: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: feedback.url(args, options),
    method: 'post',
})

feedback.form = feedbackForm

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

const interviewPrep = {
    show: Object.assign(show, show),
    mock: Object.assign(mock, mockA0ae3f),
    answer: Object.assign(answer, answer),
    feedback: Object.assign(feedback, feedback),
    store: Object.assign(store, store),
}

export default interviewPrep