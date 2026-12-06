
import {
    SlashCommandBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ComponentType,
    PermissionFlagsBits
} from 'discord.js';

const REVIEW_CHANNEL_ID = [1559070450976297041];

const DEPARTMENTS = [
    'Trainee',
    'Staff',
    'COMS',
    'SVS Entertainment'
];

async function askQuestion(dm, user, question) {
    while (true) {
        await dm.send(question);

        const collected = await dm.awaitMessages({
            filter: message => message.author.id === user.id,
            max: 1,
            time: 5 * 60 * 1000
        });

        if (!collected.size) {
            throw new Error('APPLICATION_TIMEOUT');
        }

        const answer = collected.first().content.trim();

        if (!answer || answer.length > 250) {
            await dm.send(
                'Please provide an answer between 1 and 250 characters.'
            );
            continue;
        }

        return answer;
    }
}

export default {
    data: new SlashCommandBuilder()
        .setName('audition')
        .setDescription('Start an RSS application'),

    async execute(interaction) {
        await interaction.deferReply({ ephemeral: true });

        const user = interaction.user;
        let dm;

        try {
            dm = await user.createDM();

            await dm.send(
                `## **RSS APPS**\n` +
                `-# ${user.tag} is now **officially** applying for @RSS application.\n\n` +
                `I'll ask you 5 questions, one at a time. Your answers will be collected for staff review.\n\n` +
                `**Question 1/5**\n` +
                `_ _\n` +
                `What is your **Discord username** and **Roblox username**?`
            );

            await interaction.editReply(
                'I sent you a DM! Please check your messages to begin your application.'
            );
        } catch {
            return interaction.editReply(
                'I could not DM you. Please enable direct messages from server members and try again.'
            );
        }

        try {
            // Question 1
            const username = await askQuestion(
                dm,
                user,
                ' '
            );

            // Question 2
            let selectedDepartment;

            while (!selectedDepartment) {
                const department = await askQuestion(
                    dm,
                    user,
                    '**Question 2/5**\nWhich department are you applying for?\n\n' +
                    DEPARTMENTS.map((d, i) => `${i + 1}. ${d}`).join('\n')
                );

                selectedDepartment = DEPARTMENTS.find(
                    d => d.toLowerCase() === department.toLowerCase()
                );

                if (!selectedDepartment) {
                    await dm.send(
                        'Please choose Trainee, Staff, COMS, or SVS Entertainment.'
                    );
                }
            }

            // Question 3
            const reason = await askQuestion(
                dm,
                user,
                '**Question 3/5**\nWhy should we choose you over the other applicants?'
            );

            // Question 4
            const timezone = await askQuestion(
                dm,
                user,
                '**Question 4/5**\nWhat is your time zone?'
            );

            // Question 5
            const concerns = await askQuestion(
                dm,
                user,
                '**Question 5/5**\nDo you have any questions or concerns? If none, say N/A.'
            );

            // Application summary
            let confirmation;

            const summary =
                `### Application Summary\n` +
                `-# Discord / Roblox: ${username}\n` +
                `-# Department: ${selectedDepartment}\n` +
                `-# Why choose you?: ${reason}\n` +
                `-# Time zone: ${timezone}\n` +
                `-# Questions / concerns: ${concerns}\n\n` +
                `Are you sure you want to submit your application?\n\n` +
                `Reply YES or NO.`;

            while (confirmation !== 'yes' && confirmation !== 'no') {
                confirmation = (
                    await askQuestion(dm, user, summary)
                ).toLowerCase();

                if (confirmation !== 'yes' && confirmation !== 'no') {
                    await dm.send('Please reply YES or NO.');
                }
            }

            if (confirmation === 'no') {
                return dm.send('Your application was not submitted.');
            }

            // Staff application message
            const reviewMessage =
                `<:white_exclamation:1578889568051273870> **NEW AUDITION APPLICATION**\n\n` +
                `**Applicant:** ${user.tag}\n` +
                `-# **Department:** ${selectedDepartment}\n` +
                `-# **Discord / Roblox:** ${username}\n` +
                `-# **Why choose you?:** ${reason}\n` +
                `-# **Time zone:** ${timezone}\n` +
                `**Questions / concerns:** ${concerns}`;

            const reviewChannel = await interaction.client.channels.fetch(
                REVIEW_CHANNEL_ID
            );

            if (!reviewChannel || !reviewChannel.isTextBased()) {
                return dm.send(
                    'The review channel could not be found. Please contact an administrator.'
                );
            }

            // Admin review buttons
            const buttons = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('rss_accept_application')
                    .setLabel('Accept')
                    .setStyle(ButtonStyle.Success),

                new ButtonBuilder()
                    .setCustomId('rss_decline_application')
                    .setLabel('Decline')
                    .setStyle(ButtonStyle.Danger)
            );

            const applicationMessage = await reviewChannel.send({
                content: reviewMessage,
                components: [buttons],
                allowedMentions: { parse: [] }
            });

            // Only administrators can review
            const collector = applicationMessage.createMessageComponentCollector({
                componentType: ComponentType.Button,
                time: 7 * 24 * 60 * 60 * 1000
            });

            collector.on('collect', async buttonInteraction => {
                if (
                    !buttonInteraction.memberPermissions?.has(
                        PermissionFlagsBits.Administrator
                    )
                ) {
                    return buttonInteraction.reply({
                        content: 'Only server administrators can review applications.',
                        ephemeral: true
                    });
                }

                const accepted =
                    buttonInteraction.customId === 'rss_accept_application';

                const status = accepted ? 'ACCEPTED' : 'DECLINED';

                const disabledButtons = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId('rss_accept_application')
                        .setLabel(accepted ? 'Accepted' : 'Accept')
                        .setStyle(ButtonStyle.Success)
                        .setDisabled(true),

                    new ButtonBuilder()
                        .setCustomId('rss_decline_application')
                        .setLabel(accepted ? 'Decline' : 'Declined')
                        .setStyle(ButtonStyle.Danger)
                        .setDisabled(true)
                );

                await buttonInteraction.update({
                    content:
                        `${reviewMessage}\n\n**Application ${status} by ${buttonInteraction.user.tag}.**`,
                    components: [disabledButtons],
                    allowedMentions: { parse: [] }
                });

                collector.stop('reviewed');
            });

            await dm.send(
                'Your application has been successfully submitted! Please wait for an administrator to review it.'
            );

        } catch (error) {
            if (error.message === 'APPLICATION_TIMEOUT') {
                return dm.send(
                    'Your application timed out. You can start again using /audition.'
                ).catch(() => {});
            }

            console.error('RSS audition error:', error);

            await dm.send(
                'Something went wrong while submitting your application. Please contact an administrator.'
            ).catch(() => {});
        }
    }
};
