<script setup lang="ts">
import type {
    PracticeFeedback,
    PracticeNote,
} from '@/features/applications/types';
import { trans } from 'laravel-vue-i18n';

defineProps<{ feedback: PracticeFeedback }>();

const note = (item: PracticeNote): string =>
    item.text ?? trans(`interview_prep.practice.checks.${item.key}`);
const lists = ['strengths', 'improvements'] as const;
</script>

<template>
    <div class="grid gap-2 text-sm">
        <p v-if="feedback.score !== undefined" class="font-semibold">
            {{
                trans('interview_prep.practice.score', {
                    score: String(feedback.score),
                })
            }}
        </p>
        <template v-for="list in lists" :key="list">
            <div v-if="feedback[list].length">
                <p class="font-medium">
                    {{ trans(`interview_prep.practice.${list}`) }}
                </p>
                <ul class="list-disc space-y-0.5 pl-5">
                    <li v-for="(item, index) in feedback[list]" :key="index">
                        {{ note(item) }}
                    </li>
                </ul>
            </div>
        </template>
        <details v-if="feedback.model_answer">
            <summary class="cursor-pointer font-medium">
                {{ trans('interview_prep.practice.model_answer') }}
            </summary>
            <p class="mt-1 whitespace-pre-line">{{ feedback.model_answer }}</p>
        </details>
    </div>
</template>
